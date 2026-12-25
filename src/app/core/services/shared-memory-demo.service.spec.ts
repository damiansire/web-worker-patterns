import { TestBed } from '@angular/core/testing';
import { Paint, SharedMemoryDemoService } from './shared-memory-demo.service';
import { WorkerExample } from '../domain/examples/example.model';
import { paintHalf } from '../domain/workers/wall.worker.logic';

/** Paints its half when it is told to: one step of each painter at a time, like two threads. */
class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  terminated = false;
  private work?: Generator<number>;

  postMessage(asked: { memory: SharedArrayBuffer; painter: number; turns: boolean }): void {
    this.work = paintHalf(new Int32Array(asked.memory), asked.painter, asked.turns);
  }
  step(): void {
    if (this.work?.next().done) {
      this.work = undefined;
      this.onmessage?.({ data: 'done' } as MessageEvent);
    }
  }
  terminate(): void {
    this.terminated = true;
  }
}

const FREE: Paint = { turns: false, paceMs: 1 };
const TURNS: Paint = { turns: true, paceMs: 1 };

describe('SharedMemoryDemoService', () => {
  let svc: SharedMemoryDemoService;
  let workers: FakeWorker[];
  let example: WorkerExample;
  const missing = () => svc.wall().filter((hands) => !hands.length).length;
  /** The two of them go at the same step until both end. */
  const paint = async (how: Paint) => {
    const painting = svc.paint(example, how);
    for (let i = 0; i < 100; i++) workers.forEach((worker) => worker.step());
    await painting;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({});
    svc = TestBed.inject(SharedMemoryDemoService);
    svc.supported.set(true);
    workers = [];
    example = {
      id: '12-shared-array-buffer',
      order: 12,
      category: 'advanced',
      i18nKey: 'examples.12-shared-array-buffer',
      demo: 'shared-memory',
      workerFactory: () => {
        workers.push(new FakeWorker());
        return workers.at(-1) as unknown as Worker;
      },
      snippets: {},
    };
  });
  afterEach(() => svc.reset());

  it('without turns some bricks are left out; with turns, none', async () => {
    await paint(FREE);
    expect(missing()).toBeGreaterThan(0);
    expect(svc.last()).toBe(FREE);
    await paint(TURNS);
    expect(missing()).toBe(0);
    expect(svc.last()).toBe(TURNS);
    expect(svc.painted().turns).toBe(24);
    expect(svc.painted().free).toBeLessThan(24);
    expect(workers).toHaveLength(2); // the same two, for every wall
  });

  it('while they paint, another wall cannot start', async () => {
    const painting = svc.paint(example, FREE);
    await svc.paint(example, TURNS);
    expect(svc.painting()).toBe(FREE);
    svc.reset();
    await painting;
  });

  it('if a painter fails it says so, the wall does not count and it can be tried again', async () => {
    await paint(TURNS);
    const painting = svc.paint(example, FREE);
    workers[0].step();
    workers[1].onerror?.({ message: 'boom' });
    await painting;
    expect(svc.error()).toBe('boom');
    expect(svc.last()).toBeNull();
    expect(missing()).toBe(svc.wall().length);
    expect(workers.every((worker) => worker.terminated)).toBe(true);

    workers.splice(0);
    await paint(TURNS);
    expect(svc.error()).toBeNull();
    expect(missing()).toBe(0);
  });

  it('without the permission of the server, main pretends to be both and no worker is born', async () => {
    svc.supported.set(false);
    svc.pause = () => Promise.resolve();
    await svc.paint(example, FREE);
    expect(missing()).toBeGreaterThan(0);
    await svc.paint(example, TURNS);
    expect(missing()).toBe(0);
    expect(workers).toEqual([]);
  });

  it('leaving halfway ends the painters and leaves the wall blank', async () => {
    // A frame always goes by before a painter in main finds out that everybody left.
    svc.pause = () => new Promise((over) => requestAnimationFrame(() => over()));
    for (const supported of [true, false]) {
      svc.supported.set(supported);
      const painting = svc.paint(example, FREE);
      svc.reset();
      await painting;
      expect(svc.painting()).toBeNull();
      expect(svc.last()).toBeNull();
      expect(missing()).toBe(svc.wall().length);
    }
    expect(workers.every((worker) => worker.terminated)).toBe(true);
  });
});
