import { sizeSteps } from '../../../../core/domain/slices';

/**
 * The stars of the page of "Seis cajas". Each one looks for the place that is the farthest from
 * the title and from the other stars: that is why they take so long, and why whoever does it
 * needs to see the page. Pure logic.
 */
export interface Sky {
  w: number;
  h: number;
  /** Where the title is: the stars go around it. */
  title: { x: number; y: number; w: number; h: number };
}
export interface Star {
  x: number;
  y: number;
}

export const STARS = 130;

/** The best of `tries` places taken at random. */
export function nextStar(
  { w, h, title }: Sky,
  stars: readonly Star[],
  tries: number,
  random: () => number = Math.random,
): Star {
  let best: Star = { x: 0, y: 0 };
  let widest = -1;
  for (let i = 0; i < tries; i++) {
    const x = random() * w;
    const y = random() * h;
    const dx = Math.max(title.x - x, 0, x - title.x - title.w);
    const dy = Math.max(title.y - y, 0, y - title.y - title.h);
    let room = dx * dx + dy * dy;
    for (let s = 0; s < stars.length && room > widest; s++) {
      const far = (x - stars[s].x) * (x - stars[s].x) + (y - stars[s].y) * (y - stars[s].y);
      if (far < room) room = far;
    }
    if (room > widest) {
      widest = room;
      best = { x, y };
    }
  }
  return best;
}

const FIRST_TRIES = 1000;
const MIN_TRIES = 40;
const MAX_TRIES = 2_000_000;

/**
 * All of them, one at a time. Each one tries as many places as this device can in its share of
 * `ms`: that is found out on the way.
 */
export function* placeStars(
  sky: () => Sky,
  ms: number,
  clock: () => number = () => performance.now(),
  random: () => number = Math.random,
): Generator<Star, void, void> {
  const stars: Star[] = [];
  const resize = sizeSteps(ms, STARS);
  let tries = FIRST_TRIES;
  while (stars.length < STARS) {
    const start = clock();
    const star = nextStar(sky(), stars, Math.round(tries), random);
    stars.push(star);
    tries = Math.min(MAX_TRIES, Math.max(MIN_TRIES, tries * resize(clock() - start)));
    yield star;
  }
}
