import { TestBed } from '@angular/core/testing';
import { ClockFace, OffscreenCanvasDemoService } from './offscreen-canvas-demo.service';
import { WorkerExample } from '../domain/examples/example.model';

/** Answers the gap it is told to, and writes down everything it is asked. */
class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  asked: string[] = [];
  terminated = false;

  postMessage(message: { type: string }): void {
    this.asked.push(message.type);
    if (message.type === 'gap') {
      queueMicrotask(() => this.onmessage?.({ data: 17 } as MessageEvent));
    }
  }
  terminate(): void {
    this.terminated = true;
  }
}

/** A canvas that can be painted, given away or not: there is none in the test environment. */
function face(): ClockFace & { given: boolean } {
  const ctx = new Proxy({}, { get: () => () => undefined, set: () => true });
  const made = { given: false, palette: { face: '', ink: '', hand: '' } };
  const canvas = {
    width: 200,
    getContext: () => ctx,
    transferControlToOffscreen: () => {
      made.given = true;
      return {};
    },
  };
  return Object.assign(made, { canvas: canvas as unknown as HTMLCanvasElement });
}

describe('OffscreenCanvasDemoService', () => {
  let svc: OffscreenCanvasDemoService;
  let fake: FakeWorker;
  let example: WorkerExample;
  let worked: number;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    svc = TestBed.inject(OffscreenCanvasDemoService);
    svc.supported.set(true);
    svc.defer = (run) => queueMicrotask(run);
    worked = 0;
    svc.work = () => void worked++;
    fake = new FakeWorker();
    example = {
      id: '14-offscreen-canvas',
      order: 14,
      category: 'optimization',
      i18nKey: 'examples.14-offscreen-canvas',
      demo: 'offscreen-canvas',
      workerFactory: () => fake as unknown as Worker,
      snippets: {},
    };
  });
  afterEach(() => svc.close());

  it('gives one canvas to the worker and keeps the other', () => {
    const [main, worker] = [face(), face()];
    svc.open(example, main, worker);
    expect([main.given, worker.given]).toEqual([false, true]);
    expect(fake.asked).toContain('init');
  });

  it('both clocks run and stop together', () => {
    svc.open(example, face(), face());
    svc.run();
    expect(svc.running()).toBe(true);
    svc.pause();
    expect(svc.running()).toBe(false);
    expect(fake.asked.slice(-2)).toEqual(['run', 'stop']);
  });

  it('it says that main is busy before the job, and what each clock lost after it', async () => {
    svc.open(example, face(), face());
    svc.run();
    const blocking = svc.block();
    expect(svc.blocked()).toBe(true);
    expect(worked).toBe(0);
    await blocking;
    expect(worked).toBe(1);
    expect(svc.blocked()).toBe(false);
    expect(svc.gaps()?.worker).toBe(17);
  });

  it('with the clocks stopped there is nothing to compare', async () => {
    svc.open(example, face(), face());
    await svc.block();
    expect(worked).toBe(0);
  });

  it('where a worker cannot paint, main paints both and no canvas is given away', async () => {
    svc.supported.set(false);
    const worker = face();
    svc.open(example, face(), worker);
    svc.run();
    await svc.block();
    expect(worker.given).toBe(false);
    expect(fake.asked).toEqual([]);
    expect(svc.gaps()).toEqual({ main: 0, worker: 0 });
  });

  it('of a worker that failed it does not say that it went on', async () => {
    svc.open(example, face(), face());
    svc.run();
    fake.onerror?.({ message: 'sin red' });
    await svc.block();
    expect(svc.error()).toBe('sin red');
    expect(svc.gaps()).toBeNull();
  });

  it('leaving while main is busy ends the worker and leaves nothing behind', async () => {
    svc.open(example, face(), face());
    svc.run();
    const blocking = svc.block();
    svc.close();
    await blocking;
    expect(fake.terminated).toBe(true);
    expect(svc.gaps()).toBeNull();
    expect(svc.blocked()).toBe(false);
  });
});
