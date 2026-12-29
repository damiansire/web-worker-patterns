import { colorsOf, PHOTO, Picture } from './photo.pictures';

/**
 * The heavy job of the story: an old photo, faded and full of grain, to be fixed. It is done in
 * strips, from above to below. On main, nothing of it is seen until main lets go of the page; in a
 * worker, each strip can be seen as soon as it is done.
 *
 * Main fixes it for some time, which feels the same on a fast laptop and on a slow phone, and the
 * worker is then asked to work each strip exactly as much: the very same job, and the very same
 * photo in the end. Pure logic, tested without a worker or a canvas.
 */
export type PhotoJob = {
  picture: Picture;
  /** For a smaller photo: only one point out of so many is worked, each way. */
  step?: number;
} & (
  | {
      strips: number;
      /** How long it lasts, on any device: each strip is worked for as long as there is. */
      ms: number;
    }
  | {
      /** How much each strip was worked by somebody else. */
      passes: readonly number[];
    }
);

/** A piece of the fixed photo, ready for a canvas. */
export interface Strip {
  /** The row where it goes. */
  from: number;
  rows: Uint8ClampedArray<ArrayBuffer>;
  passes: number;
  /** The points of each row, if it is not the big photo. */
  width?: number;
}

/** What the photo is fixed in when nobody asks for another thing. */
export const STRIPS = 25;

const { width, height } = PHOTO;
/** How much is left of the colors: the rest is the yellow of the paper. */
const LEFT = 0.3;
const PAPER = [214, 196, 170];
const GRAIN = 70;
/** With fewer readings there would still be grain in the fixed photo. */
export const MIN_PASSES = 8;

/** Some number from 0 to 1 for each point of the photo, always the same. */
function speck(col: number, row: number): number {
  let mix = Math.imul(col + 1, 374761393) + Math.imul(row + 1, 668265263);
  mix = Math.imul(mix ^ (mix >>> 13), 1274126177);
  return ((mix ^ (mix >>> 16)) >>> 0) / 2 ** 32;
}

/**
 * Reads some rows of the old photo and adds them to what was read before. No reading is like the
 * others: each one has its own grain, and falls on another spot of each point. In steps, it only
 * reads one point out of so many, each way.
 */
function read(picture: Picture, from: number, sums: Float64Array, pass: number, step = 1): void {
  const right = (0.5 + pass * 0.7549) % 1;
  const down = (0.5 + pass * 0.5698) % 1;
  const other = pass * 0.61803;
  // Once, outside of the loop. Asked for at every point, Chromium 161 left the loop unoptimized in a
  // worker, who took over three times as long as main for the same photo.
  const colorOf = colorsOf(picture);
  for (let i = 0, row = from; i < sums.length; row += step) {
    for (let col = 0; col < width; col += step, i += 3) {
      const color = colorOf(col + right, row + down);
      const grain = (((speck(col, row) + other) % 1) - 0.5) * GRAIN;
      for (let c = 0; c < 3; c++) sums[i + c] += PAPER[c] + (color[c] - PAPER[c]) * LEFT + grain;
    }
  }
}

/** The average of what was read, with its colors `stronger` than they were. */
function rowsOf(
  sums: Float64Array,
  passes: number,
  stronger: number,
): Uint8ClampedArray<ArrayBuffer> {
  const rows = new Uint8ClampedArray((sums.length / 3) * 4).fill(255);
  for (let i = 0, at = 0; i < sums.length; i += 3, at += 4) {
    for (let c = 0; c < 3; c++) {
      rows[at + c] = PAPER[c] + (sums[i + c] / passes - PAPER[c]) * stronger;
    }
  }
  return rows;
}

/** The old photo, as it came. In steps, a smaller one, that is quicker to make. */
export function oldPhoto(picture: Picture, step = 1): Uint8ClampedArray<ArrayBuffer> {
  const sums = new Float64Array((width / step) * (height / step) * 3);
  read(picture, 0, sums, 0, step);
  return rowsOf(sums, 1, 1);
}

/**
 * Fixes the photo, one strip each time it is asked for the next one. A strip is read over and over:
 * in the average the grain goes away, and only then its colors can be brought back.
 */
export function* fixPhoto(
  job: PhotoJob,
  now: () => number = () => performance.now(),
): Generator<Strip, void, void> {
  const { picture, step = 1 } = job;
  const across = width / step;
  const strips = 'ms' in job ? job.strips : job.passes.length;
  let left = 'ms' in job ? job.ms : 0;
  for (let i = 0; i < strips; i++) {
    const start = now();
    const from = Math.round((height * i) / strips / step);
    const to = Math.round((height * (i + 1)) / strips / step);
    const sums = new Float64Array(across * (to - from) * 3);
    const enough =
      'ms' in job
        ? (done: number) => done >= MIN_PASSES && now() - start >= left / (strips - i)
        : (done: number) => done >= job.passes[i];
    let passes = 0;
    do read(picture, from * step, sums, passes++, step);
    while (!enough(passes));
    const rows = rowsOf(sums, passes, 1 / LEFT);
    left -= now() - start;
    yield { from, rows, passes, width: across };
  }
}

/**
 * Puts a strip in its place, on a canvas of the page or on the one a worker was lent, which is made
 * as small as the photo.
 */
export function paintStrip(
  ctx: Pick<OffscreenCanvasRenderingContext2D, 'putImageData'> & {
    canvas: { width: number; height: number };
  },
  { from, rows, width: across = width }: Strip,
): void {
  const { canvas } = ctx;
  if (canvas.width !== across) {
    Object.assign(canvas, { width: across, height: (across * height) / width });
  }
  ctx.putImageData(new ImageData(rows, across), 0, from);
}

// ── What the page and the worker tell each other ──
export interface PhotoOrder {
  job: PhotoJob;
  /**
   * Missing when the browser can't lend one: then each strip goes back in a message. It can come
   * before the job, with a job of no strips at all, and then the next order is for the same one.
   */
  canvas: OffscreenCanvas | 'same' | null;
}

export type PhotoReport =
  | { type: 'strip'; strip: Strip }
  /**
   * How long it took, from the first strip to the last one. The ones he painted himself come with
   * it: in Firefox, what is on a lent canvas can go away with whoever painted it.
   */
  | { type: 'done'; ms: number; painted?: Strip[] };
