import { sizeSteps } from '../slices';

/**
 * The jobs of "Seis cajas". Each one is written once and runs where the player sends it: on main,
 * which can't attend the page meanwhile, or in a worker. None of them waits for a clock: what
 * takes long here is the work itself, made to measure so that it lasts about the same anywhere.
 * Pure logic, tested without a worker or a canvas.
 */

// ── A photo to make smaller ──
export type Picture = 'hills' | 'sea' | 'night';

/** The small photo, and about how long it has to take. */
export interface PhotoJob {
  picture: Picture;
  width: number;
  height: number;
  ms: number;
}

type Rgb = readonly [number, number, number];

const INK = {
  sky: [188, 220, 245],
  sun: [243, 194, 79],
  hill: [134, 194, 122],
  grass: [79, 155, 87],
  dusk: [249, 207, 166],
  ember: [232, 131, 58],
  water: [107, 159, 208],
  foam: [140, 183, 222],
  wood: [176, 92, 52],
  paper: [255, 253, 248],
  red: [229, 83, 75],
  navy: [47, 53, 96],
  far: [75, 79, 134],
  near: [42, 45, 82],
  moon: [246, 230, 201],
} satisfies Record<string, Rgb>;

const inside = (x: number, y: number, cx: number, cy: number, r: number) =>
  (x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r;

/** The color of the huge photo at a point. It is 1 tall and as wide as the small one says. */
export function colorAt(picture: Picture, x: number, y: number): Rgb {
  if (picture === 'hills') {
    if (y > 0.8 + 0.05 * Math.sin(x * 4 + 0.6)) return INK.grass;
    if (y > 0.36 + Math.abs(x - 0.5) * 0.9 || y > 0.5 + Math.abs(x - 1.02) * 0.8) return INK.hill;
    return inside(x, y, 1.26, 0.24, 0.11) ? INK.sun : INK.sky;
  }
  if (picture === 'sea') {
    if (y > 0.58 && y < 0.67 && Math.abs(x - 0.6) < 0.27 - (y - 0.58) * 1.4) return INK.wood;
    if (y < 0.55 && x > 0.62 && y > 0.12 + (x - 0.62) * 1.7) return INK.red;
    if (y < 0.55 && x < 0.58 && y > 0.22 + (0.58 - x) * 1.5) return INK.paper;
    if (y > 0.64) return Math.sin(x * 26 + y * 60) > 0.86 ? INK.foam : INK.water;
    return inside(x, y, 1.24, 0.56, 0.19) ? INK.ember : INK.dusk;
  }
  if (y > 0.84 + 0.04 * Math.sin(x * 5)) return INK.near;
  if (y > 0.52 + Math.abs(x - 1.05) * 0.8 || y > 0.62 + Math.abs(x - 0.4) * 0.7) return INK.far;
  if (inside(x, y, 0.42, 0.28, 0.14) && !inside(x, y, 0.5, 0.24, 0.13)) return INK.moon;
  const star =
    inside(x, y, 0.82, 0.18, 0.018) ||
    inside(x, y, 1.12, 0.3, 0.014) ||
    inside(x, y, 1.36, 0.14, 0.018) ||
    inside(x, y, 0.14, 0.46, 0.014);
  return star ? INK.moon : INK.navy;
}

/**
 * Rows `from` to `to` of the small photo, ready for a canvas. Each of its pixels is the average of
 * `samples` x `samples` of the huge one.
 */
export function shrinkRows(
  { picture, width, height }: Pick<PhotoJob, 'picture' | 'width' | 'height'>,
  samples: number,
  from: number,
  to: number,
): Uint8ClampedArray<ArrayBuffer> {
  const rows = new Uint8ClampedArray(width * (to - from) * 4);
  const pixel = 1 / height;
  const step = pixel / samples;
  const share = 1 / (samples * samples);
  let at = 0;
  for (let row = from; row < to; row++) {
    for (let col = 0; col < width; col++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let j = 0; j < samples; j++) {
        const y = row * pixel + (j + 0.5) * step;
        for (let i = 0; i < samples; i++) {
          const color = colorAt(picture, col * pixel + (i + 0.5) * step, y);
          r += color[0];
          g += color[1];
          b += color[2];
        }
      }
      rows[at++] = r * share;
      rows[at++] = g * share;
      rows[at++] = b * share;
      rows[at++] = 255;
    }
  }
  return rows;
}

const now = () => performance.now();

/** Rows the worker paints before letting go of his thread: only then they are seen. */
export const STRIP_ROWS = 6;
const FIRST_SAMPLES = 16;
const MIN_SAMPLES = 3;
const MAX_SAMPLES = 160;

export interface Strip {
  from: number;
  rows: Uint8ClampedArray<ArrayBuffer>;
}

/**
 * The small photo from above to below, one strip at a time. The huge one is as big as this device
 * can shrink in the time the job says: that is found out on the way.
 */
export function* shrinkPhoto(
  photo: PhotoJob,
  rowsEach = STRIP_ROWS,
  clock = now,
): Generator<Strip, void, void> {
  const { height, ms } = photo;
  const resize = sizeSteps(ms, Math.ceil(height / rowsEach));
  let samples = FIRST_SAMPLES;
  for (let from = 0; from < height; from += rowsEach) {
    const start = clock();
    const to = Math.min(height, from + rowsEach);
    const rows = shrinkRows(photo, Math.round(samples), from, to);
    // Twice the samples is four times the work.
    samples *= Math.sqrt(resize(clock() - start));
    samples = Math.min(MAX_SAMPLES, Math.max(MIN_SAMPLES, samples));
    yield { from, rows };
  }
}

// ── A list to sort ──
const SURNAMES = [
  'Acosta',
  'Álvarez',
  'Benítez',
  'Cabrera',
  'Castro',
  'Díaz',
  'Domínguez',
  'Escobar',
  'Fernández',
  'Giménez',
  'Gómez',
  'Herrera',
  'Ibáñez',
  'Juárez',
  'Ledesma',
  'López',
  'Martínez',
  'Méndez',
  'Núñez',
  'Ñáñez',
  'Olivera',
  'Pérez',
  'Quiroga',
  'Ramírez',
  'Ríos',
  'Sánchez',
  'Suárez',
  'Torres',
  'Vázquez',
  'Zárate',
];
const NAMES = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fer', 'Guille', 'Ine', 'Juli', 'Lu', 'Sol'];

/** The same list for the same seed. */
export function makeNames(count: number, seed = 7): string[] {
  let state = seed;
  const any = (list: readonly string[]) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return list[Math.floor((state / 2 ** 32) * list.length)];
  };
  return Array.from({ length: count }, () => `${any(SURNAMES)} ${any(SURNAMES)}, ${any(NAMES)}`);
}

const { compare } = new Intl.Collator('es');

/** One single call: once it starts there is no way to stop it halfway. */
export const sortNames = (names: string[]): string[] => names.sort(compare);

const TRY_NAMES = 1500;
const MAX_NAMES = 400_000;

/** How many names take about `ms`, if each comparison takes `each`. */
function namesIn(ms: number, each: number): number {
  let count = TRY_NAMES;
  for (let round = 0; round < 8; round++) {
    count = Math.min(MAX_NAMES, Math.max(TRY_NAMES, ms / (each * Math.log2(count))));
  }
  return Math.round(count);
}

/**
 * Sorts a list as long as this device can sort in about `ms`. To know how long that is, it starts
 * with a short one, and then with another not so short.
 */
export function sortFor(ms: number, clock = now): string[] {
  const start = clock();
  const sorted = (count: number, seed: number) => {
    const from = clock();
    const names = sortNames(makeNames(count, seed));
    const each = Math.max(1e-7, (clock() - from) / (count * Math.log2(count)));
    return { names, each };
  };
  sorted(TRY_NAMES, 3); // the first time is slower
  const short = sorted(TRY_NAMES, 11);
  const longer = sorted(namesIn(ms / 12, short.each), 5);
  return sorted(namesIn(ms - (clock() - start), longer.each), 7).names;
}

/** The first surnames of a sorted list, each one once. */
export function firstOnes(sorted: readonly string[], count: number): string[] {
  const seen = new Set<string>();
  for (const name of sorted) {
    seen.add(name.slice(0, name.indexOf(' ')));
    if (seen.size === count) break;
  }
  return [...seen];
}

// ── What the page and the worker tell each other ──
export type ChoreOrder = { id: number } & (
  | {
      type: 'photo';
      job: PhotoJob;
      /** Missing when the browser can't hand a canvas over: then the rows go back in messages. */
      canvas: OffscreenCanvas | null;
    }
  | { type: 'sort'; ms: number }
  | { type: 'sum'; numbers: readonly number[] }
  /** Something of the page: he will try, and tell what he ran into. */
  | { type: 'page' }
);

export type ChoreReport = { id: number } & (
  | { type: 'rows'; from: number; rows: Uint8ClampedArray<ArrayBuffer> }
  | { type: 'no-page'; reason: string }
  /**
   * `ms` is what he worked, without the trip. `painted`, what he painted himself: in Firefox, what
   * is on a lent canvas can go away with whoever painted it.
   */
  | { type: 'done'; ms: number; total?: number; first?: string[]; painted?: Strip[] }
);
