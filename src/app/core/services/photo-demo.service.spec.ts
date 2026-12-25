import { TestBed } from '@angular/core/testing';
import { Worker as NodeWorker } from 'node:worker_threads';
import { work } from '../domain/workers/effort';
import { PhotoJob, PhotoOrder, PhotoReport, Strip } from '../domain/workers/photo.worker.logic';
import { WorkerLike } from '../domain/workers/worker-like';
import { OldPhoto, PhotoDemoService } from './photo-demo.service';

/** Lets whoever was waiting go on. */
const settle = () => new Promise((done) => setTimeout(done));

class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  orders: PhotoOrder[] = [];
  terminated = false;

  postMessage(order: PhotoOrder): void {
    this.orders.push(order);
  }
  terminate(): void {
    this.terminated = true;
  }
  say(report: PhotoReport): Promise<unknown> {
    this.onmessage?.({ data: report } as MessageEvent);
    return settle();
  }
  finish = () => this.say({ type: 'done', ms: 0 });
}

const JOB: PhotoJob = { picture: 'beach', step: 60, passes: [1, 1, 1] };
const STRIP: Strip = { from: 0, rows: new Uint8ClampedArray(4), passes: 1 };

describe('PhotoDemoService', () => {
  let svc: PhotoDemoService;
  let fake: FakeWorker;
  let t: number;
  let frame: () => void;
  let painted: Strip[];
  let canvas: OffscreenCanvas | null;
  const sheet = async (): Promise<OldPhoto> => ({
    paint: (strip) => painted.push(strip),
    lend: () => canvas,
  });

  beforeEach(() => {
    TestBed.configureTestingModule({});
    svc = TestBed.inject(PhotoDemoService);
    fake = new FakeWorker();
    painted = [];
    canvas = null;
    t = 0;
    svc.clock = () => t;
    svc.defer = (run) => run();
    svc.createWorker = () => fake as unknown as WorkerLike;
    svc.everyFrame = (run) => {
      frame = run;
      return () => (frame = () => undefined);
    };
  });

  it('main starts after saying it is busy, and by the end he put every strip', async () => {
    let start: (() => void) | undefined;
    svc.defer = (run) => (start = run);
    const run = svc.runMain(JOB, sheet);
    await settle();
    expect(svc.phase()).toBe('main');
    expect([svc.main(), painted]).toEqual([null, []]);

    start?.();
    await run;
    expect(svc.phase()).toBe('idle');
    expect(svc.main()).toEqual({ ms: 0, frames: [], done: true });
    expect(painted.map((strip) => strip.from)).toEqual([0, 2, 3]);
  });

  it('being born is measured apart, and only the first time', async () => {
    void svc.runWorker(JOB, sheet);
    await settle();
    t = 45;
    await fake.finish(); // it is born
    expect(svc.birthMs()).toBe(45);
    expect(fake.orders.at(-1)?.job).toEqual(JOB);
    t = 345;
    await fake.finish();
    expect(svc.worker()?.ms).toBe(300);

    void svc.runWorker(JOB, sheet);
    await settle();
    expect(fake.orders).toHaveLength(3); // the job, straight away
    t = 645;
    await fake.finish();
    expect(svc.worker()?.ms).toBe(300);
    expect(svc.birthMs()).toBe(45);
  });

  it('while the worker works, each frame main draws is written down', async () => {
    void svc.runWorker(JOB, sheet);
    await settle();
    await fake.finish();
    t = 16;
    frame();
    t = 33;
    frame();
    expect(svc.worker()).toEqual({ ms: 33, frames: [16, 33], done: false });
    t = 40;
    await fake.finish();
    expect(svc.worker()).toEqual({ ms: 40, frames: [16, 33], done: true });
    expect(svc.phase()).toBe('idle');
  });

  it('the worker gets the canvas, and if there is none the page puts what it sends', async () => {
    void svc.runWorker(JOB, sheet);
    await settle();
    await fake.finish();
    await fake.say({ type: 'strip', strip: STRIP });
    expect(painted).toEqual([STRIP]);
    await fake.finish();

    canvas = {} as OffscreenCanvas;
    void svc.runWorker(JOB, sheet);
    await settle();
    expect(fake.orders.map((order) => order.canvas)).toEqual([null, null, canvas]);
  });

  it('if the worker fails, nobody is left waiting', async () => {
    const run = svc.runWorker(JOB, sheet);
    await settle();
    fake.onerror?.({ message: 'boom' });
    await run;
    expect(svc.error()).toBe('boom');
    expect(svc.phase()).toBe('idle');
    expect(svc.worker()).toBeNull();
    expect(fake.terminated).toBe(true);
  });

  it('in a browser without workers it says so, and main can still do it', async () => {
    svc.createWorker = () => {
      throw new ReferenceError('Worker is not defined');
    };
    await svc.runWorker(JOB, sheet);
    expect([svc.phase(), svc.worker()]).toEqual(['idle', null]);
    expect(svc.error()).toContain('no puede crear uno');

    await svc.runMain(JOB, sheet);
    expect(svc.main()?.done).toBe(true);
  });

  it('leaving halfway ends the worker and forgets the job', async () => {
    const run = svc.runWorker(JOB, sheet);
    await settle();
    await fake.finish();
    svc.reset();
    await run;
    expect(fake.terminated).toBe(true);
    expect([svc.phase(), svc.worker(), svc.birthMs()]).toEqual(['idle', null, null]);
  });

  it('leaving before anybody started makes nobody work', async () => {
    const runs = [svc.runMain(JOB, sheet)];
    svc.reset();
    runs.push(svc.runWorker(JOB, sheet));
    svc.reset();
    await Promise.all(runs);
    expect([painted, fake.orders]).toEqual([[], []]);
    expect([svc.phase(), svc.main(), svc.worker()]).toEqual(['idle', null, null]);
  });
});

/**
 * Measured for real, with nothing fake: what lesson 04 teaches is that the page stops if main works
 * and goes on if a worker does. Here it is a number: the turns that the event loop gets to give
 * during the SAME work. jsdom has no `Worker`, so the thread is one of `node:worker_threads`, and
 * what matters (that this one is left free) does not depend on which of the two it is.
 */
describe('the same work here or in another thread, for real', () => {
  const TURNS = 60_000_000;
  let turns: number;
  let counting: ReturnType<typeof setInterval>;
  beforeEach(() => {
    turns = 0;
    counting = setInterval(() => turns++, 1);
  });
  afterEach(() => clearInterval(counting));

  it('here, the event loop does not give a single turn until it ends', () => {
    const start = performance.now();
    work(TURNS);
    expect(performance.now() - start).toBeGreaterThan(5);
    expect(turns).toBe(0);
  });

  it('in another thread, it goes on giving turns', async () => {
    const worker = new NodeWorker(
      `
        const { parentPort } = require('node:worker_threads');
        const work = ${work.toString()};
        parentPort.on('message', (turns) => parentPort.postMessage(work(turns)));
      `,
      { eval: true },
    );
    try {
      await new Promise((done, failed) => {
        worker.on('message', done);
        worker.on('error', failed);
        worker.postMessage(TURNS);
      });
      expect(turns).toBeGreaterThan(0);
    } finally {
      await worker.terminate();
    }
  }, 10_000);
});
