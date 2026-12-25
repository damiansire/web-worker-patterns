/**
 * How the game knows for how long the page was really stuck: a heartbeat that runs on main.
 * When it comes late, main was busy with something and nobody was attending the page. That way
 * the numbers of the end are the ones of whoever played, whatever screen it was on.
 */
export const BEAT_MS = 100;

/** Shorter than this, nobody notices. */
const NOTICED_MS = 400;
/** Longer than this it was not the game: the computer slept, or the tab was put away. */
const NOT_US_MS = 6000;
/** What gets stuck here is something the player just touched. */
const TOUCHED_MS = 5000;

export interface Heartbeat {
  /** When the previous beat was, and when this one came. */
  last: number;
  now: number;
  /** The last time the player touched something. */
  touchedAt: number;
  /** Opening a screen keeps main busy too, and that is nobody's fault. */
  loadingUntil: number;
}

/** The screens of the story. What is played on a trial (`/prueba/…`) is not part of it. */
export const isStory = (url: string): boolean => !/\/prueba(\/|$)/.test(url);

/** For how long the page was stuck between two beats, in ms. Zero when it was not. */
export function stuckFor({ last, now, touchedAt, loadingUntil }: Heartbeat): number {
  const late = now - last - BEAT_MS;
  if (late < NOTICED_MS || late > NOT_US_MS) return 0;
  if (last < loadingUntil || last - touchedAt > TOUCHED_MS) return 0;
  return late;
}
