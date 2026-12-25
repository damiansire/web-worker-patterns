import { Point, WAY } from './bridge';
import { cross, Crossing, hear, lead, orderFor, START } from './bridge-crossing';
import { News, Order, Walker } from './workers/bridge.worker.logic';

const FRAME = 16;
const [LEFT, RIGHT] = [WAY[0], WAY[WAY.length - 1]];

/**
 * Main and the walker, each one with its own time: what one says arrives in the next frame of the
 * other. While main is busy the walker goes on, and what he says waits in the queue.
 */
class Talk {
  main: Crossing = START;
  readonly walker = new Walker(WAY);
  said: Order[] = [];
  private toMain: News[] = [];
  private toWalker: Order[] = [];
  private lastSaid = 'stand';
  private toldAt = 0;
  private time = 0;
  private busy: [number, number] = [-1, -1];

  /** What main does when it is told or asked something. */
  do(next: Crossing): void {
    this.main = next;
    const order = orderFor(next);
    if (!order) return;
    this.main = { ...next, told: order.toward };
    if (order.toward) this.toldAt = this.time;
    this.said.push(order);
    this.toWalker.push(order);
  }

  runs(ms: number, main: 'free' | 'busy' = 'free'): void {
    const until = this.time + ms;
    if (main === 'busy') this.busy = [this.time, until];
    while (this.time < until) {
      this.time += FRAME;
      this.toWalker.splice(0).forEach((order) => this.walker.hear(order));
      this.walker.tick(FRAME);
      const { doing, at, trip, turns } = this.walker;
      if (doing !== 'stand' || this.lastSaid !== 'stand') {
        this.toMain.push({ doing, at: { ...at }, trip, turns, time: this.time });
        this.lastSaid = doing;
      }
      if (main === 'free') this.listens();
    }
  }

  private listens(): void {
    for (const news of this.toMain.splice(0)) {
      const busy = news.time >= this.busy[0] && news.time <= this.busy[1];
      this.do(hear(this.main, news, busy, news.time < this.toldAt));
    }
  }
}

describe('crossing the bridge of lesson 14', () => {
  let talk: Talk;
  beforeEach(() => (talk = new Talk()));
  const crossing = () => talk.do(cross(talk.main));

  it('with main free, main tells him where to turn and he gets to the other side', () => {
    crossing();
    talk.runs(2600);
    expect(talk.main).toMatchObject({ ending: 'led', home: RIGHT, goal: null, doing: 'stand' });
    // Towards the first turn, towards the second one and towards the other side.
    expect(talk.said.map(({ toward }) => toward)).toEqual(WAY.slice(1));
  });

  it('with main busy he goes straight on where the bridge turned, falls and comes back', () => {
    crossing();
    talk.runs(2400, 'busy');
    expect(['swim', 'hop']).toContain(talk.walker.doing);
    talk.runs(1200);
    expect(talk.main).toMatchObject({ ending: 'fell', home: LEFT, doing: 'stand' });
    expect(talk.walker.at).toEqual(LEFT);
  });

  it('what main says late, when he is in the water, does not move him afterwards', () => {
    crossing();
    talk.runs(2400, 'busy');
    talk.runs(4000);
    expect(talk.walker).toMatchObject({ doing: 'stand', at: LEFT });
  });

  it('with the map he turns by himself, and main only told him where to', () => {
    talk.walker.hasMap = true;
    talk.main = { ...talk.main, hasMap: true };
    crossing();
    talk.runs(2400, 'busy');
    expect(talk.walker).toMatchObject({ doing: 'stand', at: RIGHT, turns: 2 });
    talk.runs(100);
    expect(talk.main).toMatchObject({ ending: 'alone', home: RIGHT });
    expect(talk.said).toHaveLength(1);
  });

  it('with the map and main free it is the same trip, but that proves nothing', () => {
    talk.walker.hasMap = true;
    talk.main = { ...talk.main, hasMap: true };
    crossing();
    talk.runs(2600);
    expect(talk.main.ending).toBe('mapped');
  });

  it('with the map and no turn left, main busy proves nothing either', () => {
    talk.walker.hasMap = true;
    talk.main = { ...talk.main, hasMap: true };
    crossing();
    talk.runs(1450);
    talk.runs(2400, 'busy');
    talk.runs(100);
    expect(talk.main).toMatchObject({ ending: 'straight', home: RIGHT });
  });

  it('it can be crossed back, and he falls there too', () => {
    crossing();
    talk.runs(2600);
    crossing();
    talk.runs(2600);
    expect(talk.main).toMatchObject({ ending: 'led', home: LEFT });
    crossing();
    talk.runs(2600);
    crossing();
    talk.runs(2400, 'busy');
    talk.runs(1200);
    expect(talk.main).toMatchObject({ ending: 'fell', home: RIGHT });
  });

  it('if there was no turn left he gets there, even with main busy', () => {
    crossing();
    talk.runs(1450);
    talk.runs(2400, 'busy');
    talk.runs(100);
    expect(talk.main).toMatchObject({ ending: 'straight', home: RIGHT });
  });

  it('wherever he is when main gets busy, he ends on land', () => {
    for (let ms = 0; ms < 2400; ms += 80) {
      for (const back of [false, true]) {
        talk = new Talk();
        if (back) {
          crossing();
          talk.runs(2600);
        }
        crossing();
        talk.runs(ms);
        talk.runs(2400, 'busy');
        talk.runs(2000);
        expect(talk.walker.doing).toBe('stand');
        expect([LEFT, RIGHT]).toContainEqual(talk.walker.at);
      }
    }
  });

  it('he walks to the finger and stops there, on the bridge', () => {
    const finger: Point = { x: 180, y: 260 };
    talk.do(lead(talk.main, finger));
    talk.runs(1500);
    expect(talk.main).toMatchObject({ doing: 'stand', goal: null, ending: null, byFinger: true });
    expect(Math.abs(talk.walker.at.x - 180)).toBeLessThan(14);
    expect(talk.walker.landed).toBe(false);
    // And from there, on to the other side.
    crossing();
    talk.runs(2400);
    expect(talk.main).toMatchObject({ ending: 'led', home: RIGHT, byFinger: false });
    expect(talk.walker.landed).toBe(true);
  });

  it('the finger can change its mind on the way', () => {
    crossing();
    talk.runs(600);
    talk.do(lead(talk.main, { x: 10, y: 200 }));
    talk.runs(1500);
    expect(talk.main).toMatchObject({ doing: 'stand', home: LEFT, ending: null });
  });

  it('touched with main busy: he goes there late, from wherever he got to by himself', () => {
    talk.walker.hasMap = true;
    talk.main = { ...talk.main, hasMap: true };
    crossing();
    talk.runs(2400, 'busy');
    // The finger is heard before the news that were waiting too.
    talk.do(lead(talk.main, { x: 330, y: 112 }, true));
    talk.runs(16);
    expect(talk.main).toMatchObject({ ending: 'alone', home: RIGHT, late: true });
    expect(talk.main.goal).toMatchObject({ x: 330 });
    talk.runs(1500);
    expect(talk.main).toMatchObject({ doing: 'stand', goal: null, byFinger: true, late: true });
    expect(Math.abs(talk.walker.at.x - 330)).toBeLessThan(4);
    // Being called late is over with the next thing he is asked.
    crossing();
    expect(talk.main.late).toBe(false);
  });

  it('touched late, but he had fallen: that is what there is to talk about', () => {
    crossing();
    talk.runs(2400, 'busy');
    talk.do(lead(talk.main, { x: 330, y: 112 }, true));
    talk.runs(3000);
    expect(talk.main).toMatchObject({ ending: 'fell', late: false, goal: null, doing: 'stand' });
    expect(talk.walker.at).toEqual(LEFT);
  });

  it('called while he swims, he comes out and goes', () => {
    crossing();
    talk.runs(1500, 'busy');
    talk.runs(300);
    crossing();
    talk.runs(5000);
    expect(talk.main).toMatchObject({ ending: 'led', home: RIGHT });
  });

  it('with the map given while he swims, he comes out and crosses with main busy again', () => {
    crossing();
    talk.runs(2400, 'busy');
    talk.runs(32);
    expect(['swim', 'hop']).toContain(talk.walker.doing);
    talk.walker.hasMap = true;
    talk.do({ ...talk.main, hasMap: true });
    crossing();
    talk.runs(32);
    talk.runs(2400, 'busy');
    talk.runs(1200);
    expect(talk.main).toMatchObject({ ending: 'alone', home: RIGHT, goal: null });
  });

  it('called back to the land where he is coming out, he stays there and nothing is left to do', () => {
    crossing();
    talk.runs(1500, 'busy');
    talk.runs(100);
    talk.do(lead(talk.main, { x: 480, y: 112 }));
    talk.runs(100);
    talk.do(lead(talk.main, { x: 20, y: 214 }));
    talk.runs(4000);
    expect(talk.walker).toMatchObject({ doing: 'stand', at: LEFT });
    expect(talk.main).toMatchObject({ doing: 'stand', goal: null, byFinger: false });
  });
});
