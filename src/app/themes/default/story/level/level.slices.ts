import { secs, tookText } from '../story.taps';

/**
 * The box cut in pieces, and what comes out of it. Between one and the next main sees to whatever
 * came, so a touch waits for one piece at most: more pieces, less waiting. And each stop costs.
 * Pure logic: every number in what is said was measured.
 */

/** How many pieces it can be cut into. Each cut is a square grid. */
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

/** It is up to the cut and not to luck: a touch can always come when a piece has just started. */
export const holdsTheLine = ({ longest }: Sliced): boolean => longest <= LINE_MS;

/** After a cut that falls short, only the finer ones are worth a try. */
export const finerThan = (pieces: number): readonly number[] => CUTS.filter((n) => n > pieces);

/** Next to the line, with one more digit: "0,2 s, and it passed 0,2 s" makes no sense. */
const exact = (ms: number): string =>
  secs(ms) === secs(LINE_MS) && ms > LINE_MS
    ? `${(ms / 1000).toLocaleString('es', { maximumFractionDigits: 2 })}\xa0s`
    : secs(ms);

/** What main says about how it went. */
export function verdict(work: Sliced): string {
  const { longest, waits } = work;
  const worst = Math.max(0, ...waits);
  if (worst > LINE_MS) {
    return holdsTheLine(work)
      ? `Uno esperó ${exact(worst)}, y no fue por un pedazo.`
      : `El que más esperó: ${exact(worst)}. Pasó la raya.`;
  }
  if (holdsTheLine(work)) {
    return waits.length
      ? `Ninguno pasó la raya. El peor esperó ${tookText(worst)}.`
      : `Ni un toque. Habrías esperado ${tookText(longest)}.`;
  }
  return waits.length
    ? `Tuviste suerte: cada pedazo dura ${exact(longest)}.`
    : `No tocaste. Habrías esperado hasta ${exact(longest)}.`;
}

/** What it costs to stop that many times. */
export function price({ pieces, stops }: Sliced): string {
  return stops >= WORTH_SAYING_MS
    ? `Eso sí: parar ${pieces - 1} veces costó ${secs(stops)}.`
    : `Y parar ${pieces - 1} veces casi no costó nada.`;
}
