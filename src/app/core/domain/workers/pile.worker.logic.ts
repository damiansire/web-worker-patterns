/**
 * A pile of little things for main to hand over to a worker: the last scene of the story.
 * Loose objects cannot be transferred, only copied, and postMessage copies them one by one on
 * the thread that sends them. So the page blocks before the worker gets anything, and nobody
 * else is to blame. Nothing here pretends to wait: it is the copy itself that takes that long.
 */
export interface LittleThing {
  color: number;
}

/** Things in each lot: small enough to stop on time, big enough for the lots to cost nothing. */
export const LOT = 25_000;

/** The copy may block the page for this long, plus the lot it was in the middle of. */
export const COPY_LIMIT_MS = 1500;

/**
 * How many lots to pile up. At its peak a copy takes about 125 bytes a thing (the things, the
 * message, and the list of what was already copied; measured in Chrome with 1 to 6 million), so
 * the pile grows with the memory the device says it has, some 45 MB for each GB, and stops at
 * 600 MB on a computer. On a phone, or when the browser doesn't say, it stops at 150 MB.
 */
export function lotsFor(memoryGb: number | undefined, isPhone: boolean): number {
  const most = isPhone || memoryGb === undefined ? 1_200_000 : 5_000_000;
  return Math.floor(Math.min(most, (memoryGb ?? Infinity) * 375_000) / LOT);
}

export function makeLot(size = LOT): LittleThing[] {
  return Array.from({ length: size }, (_, i) => ({ color: i % 6 }));
}

/**
 * The same pile in a single box: what each thing says, one byte after the other. A box of memory
 * (its `buffer`) can be given to a worker; loose objects cannot.
 */
export function packPile(lots: readonly LittleThing[][]): Uint8Array<ArrayBuffer> {
  const box = new Uint8Array(lots.reduce((total, lot) => total + lot.length, 0));
  let at = 0;
  for (const lot of lots) for (const thing of lot) box[at++] = thing.color;
  return box;
}

/** What the copy really was: how many things went through, and how long the page waited. */
export interface PileCopy {
  things: number;
  ms: number;
}

/**
 * Sends the whole pile in ONE message, but never blocks for much longer than `limitMs`. A copy
 * cannot be interrupted, so it runs out of things instead: each lot sits behind a getter, which
 * structured clone reads when it gets there, and past the limit there is nothing behind it.
 */
export function copyPile(
  lots: readonly LittleThing[][],
  limitMs: number,
  send: (message: unknown) => void,
  now: () => number = () => performance.now(),
): PileCopy {
  const start = now();
  let things = 0;
  send(
    lots.map((lot) => ({
      get things() {
        if (now() - start >= limitMs) return null;
        things += lot.length;
        return lot;
      },
    })),
  );
  return { things, ms: now() - start };
}
