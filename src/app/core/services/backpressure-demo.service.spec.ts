import { TestBed } from '@angular/core/testing';
import { BackpressureDemoService, FEW, Pace, REQUESTS } from './backpressure-demo.service';
import { JobSize } from './job-size.service';
import { WorkerExample } from '../domain/examples/example.model';

const JOB_MS = 10;

/** Has its own line, like a real one, and does the first it has when it is told to. */
class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  waiting = 0;
  mostWaiting = 0;
  terminated = false;

  postMessage(): void {
    this.waiting++;
    this.mostWaiting = Math.max(this.mostWaiting, this.waiting);
  }
  terminate(): void {
    this.terminated = true;
  }
}

describe('BackpressureDemoService', () => {
  let svc: BackpressureDemoService;
  let workers: FakeWorker[];
  let example: WorkerExample;
  let now: number;
  const worker = () => workers.at(-1)!;
  /** Does as many as `jobs`, one after the other: each one takes the same. */
  const work = async (jobs = Infinity) => {
    while (jobs > 0 && svc.pace()) {
      await new Promise((settled) => setTimeout(settled));
      if (!worker().waiting) continue;
      worker().waiting--;
      now += JOB_MS;
      worker().onmessage?.({} as MessageEvent);
      jobs--;
    }
  };
  const round = async (pace: Pace) => {
    const running = svc.run(example, pace);
    await work();
    await running;
    return svc.rounds()[pace]!;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: JobSize, useValue: { limitFor: (ms: number) => ms } }],
    });
    svc = TestBed.inject(BackpressureDemoService);
    now = 0;
    svc.clock = () => now;
    workers = [];
    example = {
      id: '11-backpressure-scheduling',
      order: 11,
      category: 'advanced',
      i18nKey: 'examples.11-backpressure-scheduling',
      demo: 'backpressure',
      workerFactory: () => {
        workers.push(new FakeWorker());
        return worker() as unknown as Worker;
      },
      snippets: {},
    };
  });
  afterEach(() => svc.reset());

  it('both ways do everything and take the same', async () => {
    const [all, few] = [await round('all'), await round('few')];
    expect(all.totalMs).toBe(REQUESTS * JOB_MS);
    expect(few.totalMs).toBe(REQUESTS * JOB_MS);
    expect(svc.line().every(({ at }) => at === 'done')).toBe(true);
    expect(workers).toHaveLength(1); // the same one, waiting for more
  });

  it('all at once, the urgent one is the last to be answered', async () => {
    const { urgentTo, totalMs } = await round('all');
    expect(urgentTo).toBe(totalMs);
    expect(svc.line().at(-1)?.urgent).toBe(true);
  });

  it('a few at a time, it only waits for the ones already sent', async () => {
    const { urgentFrom, urgentTo } = await round('few');
    expect(urgentTo - urgentFrom).toBe((FEW + 1) * JOB_MS);
    expect(worker().mostWaiting).toBe(FEW);
  });

  it('during a round another one cannot start', async () => {
    void svc.run(example, 'few');
    await work(6);
    const line = svc.line();
    await svc.run(example, 'all');
    expect(svc.line()).toBe(line);
    expect(svc.pace()).toBe('few');
  });

  it('if the worker fails it says so, counts nothing and can be tried again', async () => {
    const running = svc.run(example, 'all');
    await work(6);
    worker().onerror?.({ message: 'boom' });
    await running;
    expect(svc.error()).toBe('boom');
    expect(svc.rounds()).toEqual({});
    expect(svc.pace()).toBeNull();

    await round('all');
    expect(svc.error()).toBeNull();
    expect(svc.rounds().all).toBeDefined();
  });

  it('leaving halfway ends the worker and leaves nothing behind', async () => {
    const running = svc.run(example, 'all');
    await work(6);
    svc.reset();
    await running;
    expect(worker().terminated).toBe(true);
    expect(svc.rounds()).toEqual({});
    expect(svc.line().every(({ at }) => at === 'main')).toBe(true);
  });
});
