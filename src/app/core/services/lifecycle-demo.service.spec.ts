import { TestBed } from '@angular/core/testing';
import { LifecycleDemoService } from './lifecycle-demo.service';
import { WorkerExample } from '../domain/examples/example.model';

class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  posted: unknown[] = [];
  terminated = false;

  postMessage(message: unknown): void {
    this.posted.push(message);
  }
  terminate(): void {
    this.terminated = true;
  }
  emit(data: unknown): void {
    this.onmessage?.({ data } as MessageEvent);
  }
}

describe('LifecycleDemoService', () => {
  let svc: LifecycleDemoService;
  let workers: FakeWorker[];
  let example: WorkerExample;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    svc = TestBed.inject(LifecycleDemoService);
    workers = [];
    example = {
      id: '06-lifecycle-termination',
      order: 6,
      category: 'management',
      i18nKey: 'examples.06-lifecycle-termination',
      demo: 'lifecycle',
      workerFactory: () => {
        const w = new FakeWorker();
        workers.push(w);
        return w as unknown as Worker;
      },
      snippets: {},
    };
  });

  it('there is no worker until a task starts, and then it says how far it is', () => {
    expect(workers).toHaveLength(0);
    svc.start(example, 10);
    expect(workers[0].posted).toEqual([{ steps: 10 }]);
    expect(svc.status()).toBe('running');

    workers[0].emit({ type: 'step', step: 3 });
    expect(svc.step()).toBe(3);
  });

  it('cut in the middle: that worker is over and what was done stays in sight', () => {
    svc.start(example, 10);
    workers[0].emit({ type: 'step', step: 4 });
    svc.terminate();

    expect(workers[0].terminated).toBe(true);
    expect(svc.status()).toBe('terminated');
    expect(svc.step()).toBe(4);
  });

  it('left alone, it gets to the end and closes itself: nobody has to cut it', () => {
    svc.start(example, 3);
    workers[0].emit({ type: 'step', step: 3 });
    workers[0].emit({ type: 'done' });
    expect(svc.status()).toBe('done');
    expect(workers[0].terminated).toBe(false);
  });

  it('a worker that is over is not used again: another one is born, from zero', () => {
    svc.start(example, 10);
    workers[0].emit({ type: 'step', step: 4 });
    svc.terminate();

    svc.start(example, 10);
    expect(workers).toHaveLength(2);
    expect(svc.births()).toBe(2);
    expect(svc.status()).toBe('running');
    expect(svc.step()).toBe(0);
  });

  it('a worker that did not load was not born, and nobody cut it', () => {
    svc.start(example, 10);
    workers[0].onerror?.(new Event('error'));
    expect(svc.status()).toBe('idle');
    expect(svc.births()).toBe(0);
    expect(svc.error()).toContain('no se pudo cargar');

    svc.start(example, 10);
    expect(svc.status()).toBe('running');
    expect(svc.error()).toBeNull();
  });

  it('where a worker cannot be made it says so, and nothing starts', () => {
    const noWorkers = () => {
      throw new ReferenceError('Worker is not defined');
    };
    svc.start({ ...example, workerFactory: noWorkers }, 10);
    expect(svc.status()).toBe('idle');
    expect(svc.births()).toBe(0);
    expect(svc.error()).toContain('no puede crear uno');
  });

  it('reset leaves no worker behind', () => {
    svc.start(example, 10);
    svc.reset();
    expect(svc.status()).toBe('idle');
    expect(svc.births()).toBe(0);
    expect(workers[0].terminated).toBe(true);
  });
});
