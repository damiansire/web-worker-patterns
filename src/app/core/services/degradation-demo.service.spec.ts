import { TestBed } from '@angular/core/testing';
import { WorkerExample } from '../domain/examples/example.model';
import { countPrimesUpTo } from '../domain/workers/primes.worker.logic';
import { ComputeDemoService } from './compute-demo.service';
import { DegradationDemoService } from './degradation-demo.service';

/** Counts for real, like the worker of the lesson, unless it is broken. */
class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  constructor(private readonly broken: boolean) {}
  postMessage({ limit }: { limit: number }): void {
    void Promise.resolve().then(() => {
      if (this.broken) this.onerror?.({ message: 'boom' });
      else this.onmessage?.({ data: { count: countPrimesUpTo(limit) } } as MessageEvent);
    });
  }
  terminate(): void {
    this.onmessage = this.onerror = null;
  }
}

describe('DegradationDemoService', () => {
  let svc: DegradationDemoService;
  let job: ComputeDemoService;
  let broken: boolean;
  let born: number;
  const example: WorkerExample = {
    id: '13-graceful-degradation',
    order: 13,
    category: 'advanced',
    i18nKey: 'examples.13-graceful-degradation',
    demo: 'degradation',
    workerFactory: () => {
      born++;
      return new FakeWorker(broken) as unknown as Worker;
    },
    snippets: {},
  };

  beforeEach(() => {
    TestBed.configureTestingModule({});
    svc = TestBed.inject(DegradationDemoService);
    job = TestBed.inject(ComputeDemoService);
    job.defer = (run) => run();
    svc.supported.set(true);
    broken = false;
    born = 0;
  });
  afterEach(() => svc.reset());

  it('with a worker the count is its own, and main does not touch it', async () => {
    await svc.count(example, 100);
    expect(job.worker()?.count).toBe(25);
    expect(job.main()).toBeNull();
  });

  it('without one, main gets to the same result, and what the worker did stays', async () => {
    await svc.count(example, 100);
    svc.off.set(true);
    await svc.count(example, 100);
    expect(job.main()?.count).toBe(25);
    expect(job.worker()?.count).toBe(25);
  });

  it('if the browser does not have workers, nobody tries to make one', async () => {
    svc.supported.set(false);
    await svc.count(example, 100);
    expect(job.main()?.count).toBe(25);
    expect(born).toBe(0);
  });

  it('if there are workers but this one fails, main does it all the same', async () => {
    broken = true;
    await svc.count(example, 100);
    expect(job.error()).toBe('boom');
    expect(job.main()?.count).toBe(25);
    expect(job.phase()).toBe('idle');
  });

  it('leaving halfway does not give the count to main', async () => {
    const counting = svc.count(example, 100);
    svc.reset();
    await counting;
    expect([job.worker(), job.main(), svc.off()]).toEqual([null, null, false]);
  });
});
