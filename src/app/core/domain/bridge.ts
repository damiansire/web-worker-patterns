/**
 * The bridge of lesson 14, in the units of its drawing. Main sees it, so it knows where it turns.
 * The worker who walks on it does not, unless somebody gives it the map.
 */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** It goes through these points and turns in the ones in the middle. Both ends are on land. */
export type Way = readonly Point[];

export const BRIDGE = { width: 560, height: 300 } as const;
export const WAY: Way = [
  { x: 62, y: 214 },
  { x: 250, y: 214 },
  { x: 250, y: 112 },
  { x: 498, y: 112 },
];

/** This far from the middle of the way there is still something under the feet. */
const FLOOR = 34;
/** This close to a turn, or to where he was going, he is already there. */
const THERE = 3;

export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

export const wayLength = (way: Way) =>
  way.slice(1).reduce((sum, to, i) => sum + distance(way[i], to), 0);

/** Where one is after walking `along` of the way. */
export function pointAt(way: Way, along: number): Point {
  let left = Math.max(0, along);
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1], way[i]];
    const long = distance(a, b);
    if (left <= long) {
      const t = long ? left / long : 0;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    left -= long;
  }
  return way[way.length - 1];
}

/** The point of the way that is closest to `p`: how far along it is, and how far from `p`. */
export function nearest(way: Way, p: Point): { point: Point; along: number; off: number } {
  let best = { point: way[0], along: 0, off: Infinity };
  let before = 0;
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1], way[i]];
    const long = distance(a, b);
    const t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / long ** 2;
    const along = Math.min(1, Math.max(0, t)) * long;
    const point = pointAt([a, b], along);
    const off = distance(point, p);
    if (off < best.off) best = { point, along: before + along, off };
    before += long;
  }
  return best;
}

/** The point of the way that is `by` further along than `at`. */
export const furtherOn = (way: Way, at: Point, by: number) =>
  pointAt(way, nearest(way, at).along + by);

export const hasFloor = (way: Way, p: Point) => nearest(way, p).off <= FLOOR;

/** Towards where to walk now to get to `goal`: the next turn or, if none is left, the goal. */
export function nextStop(way: Way, at: Point, goal: Point): Point {
  const [from, to] = [nearest(way, at).along, nearest(way, goal).along];
  const turns = way.slice(1, -1).map((turn) => ({ turn, along: nearest(way, turn).along }));
  const ahead =
    to >= from
      ? turns.find(({ along }) => along > from + THERE && along < to)
      : turns.reverse().find(({ along }) => along < from - THERE && along > to);
  return ahead?.turn ?? goal;
}
