import { TestBed } from '@angular/core/testing';
import { BOX_SIZES, CloneCostDemoService } from './clone-cost-demo.service';
import { WorkerExample } from '../domain/examples/example.model';

/** Says that each box arrived, unless it is told to fail. */
class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  boxes: unknown[][] = [];
  failsAt = Infinity;
  terminated = false;

  postMessage(box: unknown[]): void {
    this.boxes.push(box);
    queueMicrotask(() =>
      this.boxes.length >= this.failsAt
        ? this.onerror?.({ message: 'boom' })
        : this.onmessage?.({ data: box.length } as MessageEvent),
    );
  }
  terminate(): void {
    this.terminated = true;
  }
}

describe('CloneCostDemoService', () => {
  let svc: CloneCostDemoService;
  let fake: FakeWorker;
  let example: WorkerExample;
  let now: number;
  /** What each copy takes, in ms. */
  let cost: number;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    svc = TestBed.inject(CloneCostDemoService);
    fake = new FakeWorker();
    now = 0;
    cost = 2;
    // It is read right before and right after each copy.
    svc.clock = () => (now += cost);
    example = {
      id: '15-clone-cost',
      order: 15,
      category: 'optimization',
      i18nKey: 'examples.15-clone-cost',
      demo: 'clone-cost',
      workerFactory: () => fake as unknown as Worker,
      snippets: {},
    };
  });

  it('a point per box, heavier each time, and none for the ones of the start', async () => {
    await svc.measure(example, 16, 16);
    const [curve] = svc.curves();
    expect(curve.points).toEqual(BOX_SIZES.map((mb) => ({ mb, ms: 2 })));
    expect(fake.boxes.at(-1)).toHaveLength(16); // the heaviest
    expect(fake.boxes[3]).toHaveLength(2); // the lightest, after the three of the start
    expect(svc.running()).toBe(false);
  });

  it('the previous curve stays, and the last one measured goes last', async () => {
    await svc.measure(example, 1, 16);
    await svc.measure(example, 16, 16);
    expect(svc.curves().map((curve) => curve.pieces)).toEqual([1, 16]);
    await svc.measure(example, 1, 16);
    expect(svc.curves().map((curve) => curve.pieces)).toEqual([16, 1]);
  });

  it('the ruler is picked at the start and does not move between curves', async () => {
    cost = 10; // 10 ms for the lightest of the most cut: about 80 for the heaviest, and twice that
    await svc.measure(example, 1, 16);
    expect(svc.ruler()).toBe(200);
    await svc.measure(example, 16, 16);
    expect(svc.ruler()).toBe(200);
  });

  it('if the worker fails, it says so and it can be tried again', async () => {
    fake.failsAt = 6;
    await svc.measure(example, 1, 16);
    expect(svc.error()).toBe('boom');
    expect(svc.running()).toBe(false);

    fake.failsAt = Infinity;
    await svc.measure(example, 1, 16);
    expect(svc.error()).toBeNull();
    expect(svc.curves()[0].points).toHaveLength(BOX_SIZES.length);
  });

  it('leaving in the middle of a curve ends the worker and nobody keeps measuring', async () => {
    const measuring = svc.measure(example, 1, 16);
    svc.reset();
    await measuring;
    expect(fake.terminated).toBe(true);
    expect(svc.running()).toBe(false);
    expect(svc.curves()).toEqual([]);
  });
});
