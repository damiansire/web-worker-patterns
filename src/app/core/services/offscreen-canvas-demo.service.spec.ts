import { TestBed } from '@angular/core/testing';
import {
  BridgeScene,
  ClockFace,
  OffscreenCanvasDemoService,
} from './offscreen-canvas-demo.service';
import { WAY } from '../domain/bridge';
import { WorkerExample } from '../domain/examples/example.model';
import { News, Order } from '../domain/workers/bridge.worker.logic';
import { realTime } from '../domain/workers/offscreen-canvas.worker.logic';

const [LEFT, FIRST_TURN, , RIGHT] = WAY;

/** Answers the gap it is told to, and writes down everything it is asked. */
class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  asked: string[] = [];
  orders: Order[] = [];
  terminated = false;

  postMessage(message: { type: string; order?: Order }): void {
    this.asked.push(message.type);
    if (message.order) this.orders.push(message.order);
    if (message.type === 'gap') {
      queueMicrotask(() => this.onmessage?.({ data: { type: 'gap', ms: 17 } } as MessageEvent));
    }
  }
  walks(news: Partial<News>): void {
    const all: News = { doing: 'walk', at: LEFT, trip: 0, turns: 0, time: realTime.now(), ...news };
    this.onmessage?.({ data: { type: 'walker', news: all } } as MessageEvent);
  }
  terminate(): void {
    this.terminated = true;
  }
}

const bridge = (): BridgeScene => ({ canvas: face().canvas, look: {} as BridgeScene['look'] });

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

  it('with the clocks stopped it starts them: if not, there would be nothing to compare', async () => {
    svc.open(example, face(), face());
    await svc.block();
    expect(svc.running()).toBe(true);
    expect(worked).toBe(1);
  });

  it('it tells the walker where to turn, once in each turn', () => {
    svc.open(example, face(), face(), bridge());
    svc.cross();
    fake.walks({ at: { x: 120, y: 214 } });
    fake.walks({ at: { x: 180, y: 214 } });
    expect(fake.orders.map(({ toward }) => toward)).toEqual([FIRST_TURN]);
    fake.walks({ at: FIRST_TURN });
    expect(fake.orders).toHaveLength(2);
  });

  it('the first time that main is busy nobody crosses; after that, it sends him right before', async () => {
    svc.open(example, face(), face(), bridge());
    await svc.block();
    expect(fake.orders).toEqual([]);
    const blocking = svc.block();
    expect(fake.orders).toMatchObject([{ toward: FIRST_TURN, goal: RIGHT }]);
    await blocking;
  });

  it('with the map it only tells him where to, and he did it alone if main was busy', async () => {
    svc.open(example, face(), face(), bridge());
    await svc.block();
    svc.giveMap(true);
    expect(fake.asked).toContain('map');
    let during = 0;
    svc.work = () => void (during = realTime.now());
    await svc.block();
    fake.walks({ at: FIRST_TURN, turns: 1, time: during });
    fake.walks({ doing: 'stand', at: RIGHT, turns: 2 });
    expect(fake.orders).toHaveLength(1);
    expect(svc.crossing()).toMatchObject({ ending: 'alone', goal: null });
  });

  it('a touch from when main was busy is known to be late, and one from now is not', async () => {
    svc.open(example, face(), face(), bridge());
    let during = 0;
    svc.work = () => void (during = realTime.now());
    await svc.block();
    svc.lead({ x: 180, y: 214 }, during);
    expect(svc.crossing()).toMatchObject({ byFinger: true, late: true });
    svc.lead({ x: 150, y: 214 });
    expect(svc.crossing()).toMatchObject({ byFinger: true, late: false });
  });

  it('taking the map back is starting over: who told him matters again', async () => {
    svc.open(example, face(), face(), bridge());
    svc.giveMap(true);
    svc.cross();
    fake.walks({ at: FIRST_TURN, turns: 1 });
    fake.walks({ doing: 'stand', at: RIGHT, turns: 2 });
    expect(svc.crossing().ending).toBe('mapped');
    svc.giveMap(false);
    expect(svc.crossing()).toMatchObject({ ending: null, hasMap: false });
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
