import { distance, nearest, nextStop, Point, WAY, wayLength } from './bridge';
import { Doing, News, Order } from './workers/bridge.worker.logic';

/**
 * How a trip over the bridge ended:
 * - `led`: main told him where to turn.
 * - `fell`: main was busy and nobody told him.
 * - `straight`: main was busy, but there was no turn in that part.
 * - `mapped`: he had the map and turned by himself, with main free.
 * - `alone`: the same, and main was busy when he did it.
 */
export type Ending = 'led' | 'fell' | 'straight' | 'mapped' | 'alone';

/** What main knows about the walker, and what it told him: its side of lesson 14. */
export interface Crossing {
  doing: Doing;
  at: Point;
  trip: number;
  turns: number;
  /** The land where he is, or the one he left. */
  home: Point;
  goal: Point | null;
  /** The last thing he was told on the way to this goal. Undefined: nothing yet. */
  told?: Point | null;
  hasMap: boolean;
  /** He is where he is because of the finger, on the bridge or on his way. */
  byFinger: boolean;
  /** That finger touched while main was busy: main only found out when it was free. */
  late: boolean;
  /** Main was busy at some moment of this trip. */
  wasBusy: boolean;
  /** He took a turn by himself while main was busy. */
  turnedAlone: boolean;
  ending: Ending | null;
}

const [LEFT, RIGHT] = [WAY[0], WAY[WAY.length - 1]];
/** The news arrive a couple of steps late: this close to the goal it is time to say "there". */
const CLOSE = 12;
/** A finger on land means the place where he stands on it. */
const LAND = 44;

export const START: Crossing = {
  doing: 'stand',
  at: LEFT,
  trip: 0,
  turns: 0,
  home: LEFT,
  goal: null,
  hasMap: false,
  byFinger: false,
  late: false,
  wasBusy: false,
  turnedAlone: false,
  ending: null,
};

const landAt = (p: Point) => [LEFT, RIGHT].find((land) => distance(land, p) < 1);

const isInWater = ({ doing }: Crossing) => doing !== 'stand' && doing !== 'walk';

/** Somebody wants him over there: as close as the bridge goes. */
export function lead(c: Crossing, finger: Point, late = false): Crossing {
  const { point, along } = nearest(WAY, finger);
  const goal = along < LAND ? LEFT : along > wayLength(WAY) - LAND ? RIGHT : point;
  return send(c, goal, { byFinger: true, late });
}

/** To the other side. */
export const cross = (c: Crossing) =>
  send(c, c.home === LEFT ? RIGHT : LEFT, { byFinger: false, late: false });

const NEW_TRIP = { turns: 0, wasBusy: false, turnedAlone: false };

function send(c: Crossing, goal: Point, why: Pick<Crossing, 'byFinger' | 'late'>): Crossing {
  if (c.doing === 'walk') return { ...c, goal, ...why };
  // He is there already.
  if (c.doing === 'stand' && distance(c.at, goal) < 1) return { ...c, late: why.late };
  return { ...c, goal, ...why, told: undefined, ...NEW_TRIP };
}

/**
 * The walker said where he is. `busy`: main was, when he said it, and it is only heard now.
 * `old`: he said it before main told him to walk to where he has to go now.
 */
export function hear(c: Crossing, news: News, busy: boolean, old = false): Crossing {
  const { doing, at, trip, turns } = news;
  const now: Crossing = {
    ...c,
    doing,
    at,
    trip,
    turns,
    wasBusy: c.wasBusy || busy,
    turnedAlone: c.turnedAlone || (busy && turns > c.turns),
  };
  if (doing === 'air' && c.doing !== 'air') {
    return { ...now, goal: null, told: undefined, byFinger: false, late: false, ending: 'fell' };
  }
  if (doing !== 'stand') return now;
  const land = landAt(at);
  // What he was told while he was in the water, or after saying this, he does now.
  const isNext = !!c.goal && distance(at, c.goal) >= 1 && (old || c.doing !== 'walk');
  const ended = isNext
    ? now
    : { ...now, goal: null, told: undefined, byFinger: c.byFinger && !land };
  if (c.doing !== 'walk' || !land || land === c.home) return ended;
  return { ...ended, ...NEW_TRIP, home: land, ending: howItEnded(now) };
}

function howItEnded({ hasMap, turnedAlone, wasBusy }: Crossing): Ending {
  if (turnedAlone) return 'alone';
  if (wasBusy) return 'straight';
  return hasMap ? 'mapped' : 'led';
}

/** What there is to tell him now, if he does not know it yet. With the map, only where to. */
export function orderFor(c: Crossing): Order | null {
  const { goal } = c;
  if (!goal) return null;
  // In the water he hears it too: it is for when he comes out, on the land he left.
  const [at, trip] = isInWater(c) ? [c.home, c.trip + 1] : [c.at, c.trip];
  // On land he stops by himself; on the bridge somebody has to tell him that it was there.
  const there = !landAt(goal) && distance(at, goal) <= CLOSE;
  const toward = c.hasMap ? goal : there ? null : nextStop(WAY, at, goal);
  return toward === c.told ? null : { toward, goal, trip };
}
