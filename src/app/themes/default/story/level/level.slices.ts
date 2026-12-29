import { secs, tookText } from '../story.taps';

/**
 * The box cut in pieces, and what comes out of it. Between one and the next main sees to whatever
 * came, so a touch waits for one piece at most: more pieces, less waiting. And each stop costs.
 * Pure logic: every number in what is said was measured.
 */

/** How many strips it can be cut into. */
export const CUTS: readonly number[] = [4, 25, 100];

/** The line that no touch should pass. Up to here, a page responds well (web.dev/articles/inp). */
export const LINE_MS = 200;

/** Stopping for less than this, all together, can't be told from noise. */
const WORTH_SAYING_MS = 100;

export interface Sliced {
  pieces: number;
  /** The longest piece. */
  longest: number;
  /** All the stops between pieces, together. */
  stops: number;
  /** What each touch waited. */
  waits: readonly number[];
}

/** Past the line, and enough to tell: some milliseconds over it read the same as the line. */
export const passesTheLine = (ms: number): boolean => ms > LINE_MS + 5;

/** It is up to the cut and not to luck: a touch can always come when a piece has just started. */
export const holdsTheLine = ({ longest }: Sliced): boolean => longest <= LINE_MS;

/** With one piece less, each of them would last as long as the line, and a little more. */
export const fewestFor = (ms: number): number => Math.floor(ms / LINE_MS) + 1;

/**
 * In the hard round you look for the fewest pieces that hold the line: they are here, between one that
 * falls short and another that is more than enough.
 */
export const CLOSE_CUTS: readonly number[] = [10, 12, 14];

/** Next to the line, with one more digit: "it waited 0,2 s and passed 0,2 s" makes no sense. */
const exact = (ms: number): string =>
  secs(ms) === secs(LINE_MS) && ms > LINE_MS
    ? `${(ms / 1000).toLocaleString('es', { maximumFractionDigits: 2 })}\xa0s`
    : secs(ms);

/** What main says about how it went. If it went well, with what it cost to stop so many times. */
export function verdict(work: Sliced): string {
  const { pieces, longest, stops, waits } = work;
  const worst = Math.max(0, ...waits);
  if (passesTheLine(worst)) {
    return holdsTheLine(work)
      ? `Uno esperó ${exact(worst)}, y no fue por un pedazo.`
      : `Uno esperó ${exact(worst)} y pasó la raya.`;
  }
  if (holdsTheLine(work)) {
    if (!waits.length) return `Ni un toque. Habrías esperado ${tookText(longest)}.`;
    const cost = stops >= WORTH_SAYING_MS ? `costó ${secs(stops)}` : 'casi no costó';
    return `Ninguno pasó la raya, y parar ${pieces - 1} veces ${cost}.`;
  }
  return waits.length
    ? `Tuviste suerte: cada uno dura ${exact(longest)}.`
    : `No tocaste. Habrías esperado hasta ${exact(longest)}.`;
}
