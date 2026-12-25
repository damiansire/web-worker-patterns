import { TestBed } from '@angular/core/testing';
import { stackOf, tookOf } from '../domain/box-round';
import { WorkerExample } from '../domain/examples/example.model';
import { JobSize } from './job-size.service';
import { WorkerPoolDemoService } from './worker-pool-demo.service';

/** Answers one job after the other, like a real one, or fails if it is told to. */
class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  jobs: number[] = [];
  terminated = false;

  constructor(private readonly fails = false) {}

  postMessage({ limit }: { limit: number }): void {
    this.jobs.push(limit);
    queueMicrotask(() =>
      this.fails
        ? this.onerror?.({ message: 'boom' })
        : this.onmessage?.({ data: { type: 'result' } } as MessageEvent),
    );
  }
  terminate(): void {
    this.terminated = true;
  }
}

const WEIGHTS = [1, 3, 1, 2, 1, 2, 1, 3];

describe('WorkerPoolDemoService', () => {
  let svc: WorkerPoolDemoService;
  let created: FakeWorker[];
  let example: WorkerExample;
  let now: number;
  let fails: boolean;
  const finished = () => vi.waitUntil(() => svc.running() === null);
  const pile = (round: string | number) => svc.rounds().get(round)!;
  /** The eight boxes, two for each of the four. */
  const giveAll = () => [1, 2, 3, 4, 1, 2, 3, 4].forEach((worker) => svc.give('hand', worker));

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: JobSize, useValue: { limitFor: (ms: number) => ms } }],
    });
    svc = TestBed.inject(WorkerPoolDemoService);
    now = 0;
    svc.clock = () => (now += 100);
    created = [];
    fails = false;
    example = {
      id: '10-worker-pool',
      order: 10,
      category: 'optimization',
      i18nKey: 'examples.10-worker-pool',
      demo: 'worker-pool',
      workerFactory: () => {
        const worker = new FakeWorker(fails);
        created.push(worker);
        return worker as unknown as Worker;
      },
      snippets: {},
    };
    svc.lay('line', WEIGHTS);
    svc.lay('hand', WEIGHTS);
  });

  it('from the line, a few workers do the whole pile, and each box says who did it', async () => {
    svc.workFromLine(example, 'line', 3, 10);
    expect(svc.running()).toBe('line');
    await finished();
    expect(created).toHaveLength(3);
    expect(tookOf(pile('line'))).toBeGreaterThan(0);
    const who = new Set(pile('line').map((box) => box.worker));
    expect([...who].sort()).toEqual([1, 2, 3]);
    expect(created.every((worker) => worker.terminated)).toBe(true);
  });

  it('by hand, each worker does its own and only its own', async () => {
    giveAll();
    svc.workByHand(example, 'hand', 10);
    expect(svc.running()).toBe('hand');
    await finished();
    expect(created.map((worker) => worker.jobs)).toEqual([
      [10, 10],
      [30, 20],
      [10, 10],
      [20, 30],
    ]);
    expect(stackOf(pile('hand'), 2).map((box) => box.id)).toEqual([2, 6]);
    expect(tookOf(pile('hand'))).toBeGreaterThan(0);
    expect(created.every((worker) => worker.terminated)).toBe(true);
  });

  it('by hand, whoever got no box is not even born', async () => {
    WEIGHTS.forEach(() => svc.give('hand', 4));
    svc.workByHand(example, 'hand', 10);
    await finished();
    expect(created).toHaveLength(1);
    expect(stackOf(pile('hand'), 4)).toHaveLength(8);
  });

  it('a heavier box is more work, and it is the same work in every round', async () => {
    svc.lay(1, WEIGHTS);
    svc.workFromLine(example, 1, 1, 10);
    await finished();
    expect(created[0].jobs).toEqual([10, 30, 10, 20, 10, 20, 10, 30]);
    svc.workFromLine(example, 'line', 2, 10);
    await finished();
    const team = [...created[1].jobs, ...created[2].jobs];
    expect(team.sort()).toEqual([...created[0].jobs].sort());
  });

  it('a round keeps what it took while another one is played', async () => {
    svc.workFromLine(example, 'line', 2, 10);
    await finished();
    const took = tookOf(pile('line'));
    giveAll();
    svc.workByHand(example, 'hand', 10);
    await finished();
    expect(tookOf(pile('line'))).toBe(took);
    svc.lay('line', WEIGHTS);
    expect(tookOf(pile('line'))).toBeNull();
    expect(tookOf(pile('hand'))).not.toBeNull();
  });

  it('while one is going on nothing else can start, and its boxes are not touched', async () => {
    svc.workFromLine(example, 'line', 2, 10);
    svc.workFromLine(example, 'line', 4, 10);
    svc.lay('line', [1]);
    svc.give('line', 4);
    expect(created).toHaveLength(2);
    expect(stackOf(pile('line'), 4)).toEqual([]);
    await finished();
    expect(pile('line')).toHaveLength(8);
  });

  it('if a worker fails it says so, counts no time and can be tried again', async () => {
    for (const round of ['line', 'hand']) {
      const play = () => {
        giveAll();
        if (round === 'hand') svc.workByHand(example, round, 10);
        else svc.workFromLine(example, round, 2, 10);
      };
      fails = true;
      play();
      await finished();
      expect(svc.error()).toBe('boom');
      expect(pile(round).some((box) => box.worker || box.to !== null)).toBe(false);

      fails = false;
      play();
      await finished();
      expect(svc.error()).toBeNull();
      expect(tookOf(pile(round))).not.toBeNull();
    }
  });

  it('leaving halfway ends the workers', () => {
    svc.workFromLine(example, 'line', 4, 10);
    svc.reset();
    giveAll();
    svc.lay('hand', WEIGHTS);
    giveAll();
    svc.workByHand(example, 'hand', 10);
    svc.reset();
    expect(created).toHaveLength(8);
    expect(created.every((worker) => worker.terminated)).toBe(true);
    expect(svc.running()).toBeNull();
    expect(svc.rounds().size).toBe(0);
  });
});
