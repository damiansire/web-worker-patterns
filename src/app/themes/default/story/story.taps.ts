/**
 * The touches of the player and the round they were made in: what the "tu página" window and the
 * two bars under the scene draw. Everything here is a measure: when each touch was really made
 * (`event.timeStamp`), when main got to it, and how long each thread had the box. The lines that
 * say one of those numbers are here too, so that none of them can say something that didn't happen.
 *
 * All the times are on the clock of `performance.now()`. Pure logic (tested without TestBed).
 */

/** A touch: when it was made, when main got to it, and where (null with the keyboard). */
export interface Tap {
  at: number;
  handled: number;
  spot: { x: number; y: number } | null;
}

/** Under this, whoever touched can't tell there was a wait. */
const AT_ONCE_MS = 100;
/** Nothing here blocks for so long: a touch older than this comes from another clock. */
const TOO_OLD_MS = 60_000;

/** When the touch was really made: the event carries it, even if main gets to it much later. */
export function tappedAt(timeStamp: number, now: number): number {
  const age = now - timeStamp;
  return age >= 0 && age < TOO_OLD_MS ? timeStamp : now;
}

export const waitOf = (tap: Tap): number => tap.handled - tap.at;

const number = (n: number, digits: number) =>
  n.toLocaleString('es', { maximumFractionDigits: digits });

/** "1,8 s", "2 s". */
export const secs = (ms: number): string => `${number(ms / 1000, 1)} s`;

/** What a wait looks like: too short to notice it, or its seconds. */
export const waitText = (ms: number): string => (ms < AT_ONCE_MS ? 'al toque' : secs(ms));

/** "una vez", "4 veces". */
export const times = (n: number): string => (n === 1 ? 'una vez' : `${n} veces`);

/** A touch as a row of the window: its bar is as long as its wait. */
export interface TapRow {
  n: number;
  /** From 0 to 1, out of the longest wait there can be. */
  share: number;
  text: string;
}

/** The first `max` touches in the order main gets to them, and how many are left out. */
export function tapRows(
  taps: readonly Tap[],
  longestMs: number,
  max = 5,
): { rows: TapRow[]; more: number } {
  const rows = taps.slice(0, max).map((tap, i) => ({
    n: i + 1,
    share: Math.min(1, Math.max(0, waitOf(tap) / longestMs)),
    text: waitText(waitOf(tap)),
  }));
  return { rows, more: taps.length - rows.length };
}

export type Lane = 'main' | 'worker';

/** One go at the box: who had it and when, and the touches that main got meanwhile. */
export interface Round {
  start: number;
  jobs: readonly { lane: Lane; from: number; to: number }[];
  taps: readonly Tap[];
}

/** The bars draw at least this much time, so that a short job looks short. */
const MIN_SPAN_MS = 3000;

/** How much time the bars have to draw, to fit all of these rounds on the same scale. */
export function spanOf(rounds: readonly (Round | null)[]): number {
  const ends = rounds.flatMap((r) =>
    r ? [...r.jobs.map((j) => j.to), ...r.taps.map((t) => t.at)].map((at) => at - r.start) : [],
  );
  return Math.max(MIN_SPAN_MS, ...ends.map((ms) => ms * 1.04));
}

export interface LaneView {
  lane: Lane;
  /** In percent of the bar. */
  jobs: { left: number; width: number; text: string }[];
  taps: { left: number; n: number }[];
}

/** The two bars of a round. The touches go on main's: he is the one who has to answer them. */
export function lanesOf(round: Round, spanMs: number): LaneView[] {
  const at = (ms: number) => ((ms - round.start) / spanMs) * 100;
  return (['main', 'worker'] as const).map((lane) => ({
    lane,
    jobs: round.jobs
      .filter((job) => job.lane === lane)
      .map((job) => ({
        left: at(job.from),
        width: at(job.to) - at(job.from),
        text: secs(job.to - job.from),
      })),
    taps: lane === 'main' ? round.taps.map((tap, i) => ({ left: at(tap.at), n: i + 1 })) : [],
  }));
}

/** How long main had the box, in ms. */
export const busyMs = (round: Round): number =>
  round.jobs.filter((j) => j.lane === 'main').reduce((ms, j) => ms + j.to - j.from, 0);

/** What a round comes down to. */
export function roundText(round: Round): string {
  const ms = busyMs(round);
  if (ms) return `${secs(ms)} sin contestarte`;
  return round.taps.length ? 'Te contestó siempre' : 'Main estuvo libre';
}

/** Same job, same computer: this much of a difference is just noise. */
const ABOUT_THE_SAME = 1.25;

/** What the worker says about how long it took, compared to main with the same box. */
export function comparedToMain(workerMs: number, mainMs: number): string {
  if (workerMs > mainMs * ABOUT_THE_SAME) return 'Tardé un poco más que main.';
  if (mainMs > workerMs * ABOUT_THE_SAME) return 'Tardé un poco menos que main.';
  return 'Tardé lo mismo que main.';
}
