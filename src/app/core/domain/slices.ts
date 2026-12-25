/**
 * The scissors: a long job done in small pieces. Between one piece and the next the thread is
 * free, so whatever was waiting (a touch, a frame) gets its turn. It takes a little longer in all,
 * and nobody waits for more than one piece.
 */
export interface Slicing {
  /** A piece ends at the first step that goes over this. */
  sliceMs?: number;
  /** Lets go of the thread, and comes back. */
  breathe?: () => Promise<void>;
  /** Asked before each piece: with `true`, what is left is not done. */
  stopped?: () => boolean;
  now?: () => number;
}

export interface Sliced {
  pieces: number;
  /** The longest anybody had to wait. */
  longestMs: number;
}

/** One frame at 60 per second, minus what the browser needs to draw it. */
const SLICE_MS = 10;

const nextFrame = () => new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done)));

/** Runs `step(0)` to `step(steps - 1)`, in order, letting go of the thread between pieces. */
export async function inSlices(
  steps: number,
  step: (i: number) => void,
  {
    sliceMs = SLICE_MS,
    breathe = nextFrame,
    stopped = () => false,
    now = () => performance.now(),
  }: Slicing = {},
): Promise<Sliced> {
  let pieces = 0;
  let longestMs = 0;
  for (let i = 0; i < steps && !stopped(); pieces++) {
    const start = now();
    do step(i++);
    while (i < steps && now() - start < sliceMs);
    longestMs = Math.max(longestMs, now() - start);
    await breathe();
  }
  return { pieces, longestMs };
}

/** From one step to the next, the work never changes more than this: one slow step proves nothing. */
const MOST = 2;

/**
 * For a job of many steps to last about `ms` on any device: told what a step took, it says by how
 * much the work of the next one has to grow or shrink. Nobody waits for a clock: the job is made
 * to measure as it goes.
 */
export function sizeSteps(ms: number, steps: number): (tookMs: number) => number {
  let left = ms;
  let toDo = steps;
  return (tookMs) => {
    left -= tookMs;
    if (--toDo < 1) return 1;
    const next = Math.max(0, left) / toDo;
    return Math.min(MOST, Math.max(1 / MOST, next / Math.max(0.01, tookMs)));
  };
}
