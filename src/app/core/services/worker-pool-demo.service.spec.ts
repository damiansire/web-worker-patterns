import { TestBed } from '@angular/core/testing';
import { JobSize } from './job-size.service';
import { WorkerPoolDemoService } from './worker-pool-demo.service';
import { WorkerExample } from '../domain/examples/example.model';

/** Answers on its own turn, like a real one, or fails if it is told to. */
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

describe('WorkerPoolDemoService', () => {
  let svc: WorkerPoolDemoService;
  let created: FakeWorker[];
  let example: WorkerExample;
  let now: number;
  let fails: boolean;
  const finished = () => vi.waitUntil(() => svc.team() === 0);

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
    svc.pile([1, 3, 1, 2, 1, 2, 1, 3]);
  });

  it('a few workers do the whole pile, and each box says who did it', async () => {
    svc.run(example, 3, 10);
    expect(svc.team()).toBe(3);
    await finished();
    expect(created).toHaveLength(3);
    expect(svc.boxes().every((box) => box.done)).toBe(true);
    const who = new Set(svc.boxes().map((box) => box.worker));
    expect([...who].sort()).toEqual([1, 2, 3]);
    expect(created.every((worker) => worker.terminated)).toBe(true);
  });

  it('a heavier box is more work, the same for one worker and for a team', async () => {
    svc.run(example, 1, 10);
    await finished();
    expect(created[0].jobs).toEqual([10, 30, 10, 20, 10, 20, 10, 30]);
    svc.run(example, 2, 10);
    await finished();
    const team = [...created[1].jobs, ...created[2].jobs];
    expect(team.sort()).toEqual([...created[0].jobs].sort());
  });

  it('keeps the time of each team, and the last one measured goes last', async () => {
    for (const workers of [1, 4, 1]) {
      svc.run(example, workers, 10);
      await finished();
    }
    expect([...svc.times()]).toEqual([
      [4, 100],
      [1, 100],
    ]);
  });

  it('while a team is at it, another one cannot start', () => {
    svc.run(example, 2, 10);
    svc.run(example, 4, 10);
    expect(created).toHaveLength(2);
    svc.reset();
  });

  it('if a worker fails it says so, counts no time and can be tried again', async () => {
    fails = true;
    svc.run(example, 2, 10);
    await finished();
    expect(svc.error()).toBe('boom');
    expect(svc.times().size).toBe(0);
    expect(svc.boxes().some((box) => box.worker || box.done)).toBe(false);

    fails = false;
    svc.run(example, 2, 10);
    await finished();
    expect(svc.error()).toBeNull();
    expect(svc.times().size).toBe(1);
  });

  it('leaving halfway ends the workers', () => {
    svc.run(example, 4, 10);
    svc.reset();
    expect(created.every((worker) => worker.terminated)).toBe(true);
    expect(svc.team()).toBe(0);
    expect(svc.boxes()).toEqual([]);
  });
});
