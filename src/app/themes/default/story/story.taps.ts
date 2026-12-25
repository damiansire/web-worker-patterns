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

/** "1,8 s", "2 s": the number and its unit never split in two lines. */
export const secs = (ms: number): string => `${number(ms / 1000, 1)}\xa0s`;

/** How long something took. The shortest took something too: "0 s" would be a lie. */
export const tookText = (ms: number): string => (ms < AT_ONCE_MS ? 'menos de 0,1\xa0s' : secs(ms));

/** "una vez", "4 veces". */
export const times = (n: number): string => (n === 1 ? 'una vez' : `${n} veces`);

/** A touch as a row of the window: its bar is as long as its wait. */
export interface TapRow {
  n: number;
  /** From 0 to 1, out of the longest wait there can be. */
  share: number;
  text: string;
}

/**
 * The touches in the order main gets to them, in `lines` lines: if they don't fit, the last line
 * is for how many more there were.
 */
export function tapRows(
  round: Round,
  longestMs: number,
  lines = 5,
): { rows: TapRow[]; more: number } {
  const { taps } = round;
  // With main free there was no wait. With main busy there was one, even if it was short.
  const free = busyMs(round) < AT_ONCE_MS;
  const shown = taps.length > lines ? taps.slice(0, lines - 1) : taps;
  const rows = shown.map((tap, i) => ({
    n: i + 1,
    share: Math.min(1, Math.max(0, waitOf(tap) / longestMs)),
    text: free && waitOf(tap) < AT_ONCE_MS ? 'al toque' : tookText(waitOf(tap)),
  }));
  return { rows, more: taps.length - rows.length };
}

export type Lane = 'main' | 'worker';

/** One go at the box: who had it and when, and the touches that main got meanwhile. */
export interface Round {
  start: number;
  /** `to` is null while they are still at it. */
  jobs: readonly { lane: Lane; from: number; to: number | null }[];
  taps: readonly Tap[];
  /** When the clock of each thread ticked, if they had one. */
  ticks?: Readonly<Record<Lane, readonly number[]>>;
}

/**
 * The bars draw at least this much time: a short job looks short, and after the box of main there
 * is room to write how long it took.
 */
const MIN_SPAN_MS = 3400;
/** What its time takes at the end of a job, in percent of the bar on a phone. */
const TEXT_FITS = 28;

/**
 * How much time the bars have to draw, to fit all of these rounds on the same scale. `now` is
 * for the job that is still going.
 */
export function spanOf(rounds: readonly Round[], now = 0): number {
  const ends = rounds.flatMap((r) =>
    [
      ...r.jobs.map((j) => j.to ?? now),
      ...r.taps.map((t) => t.at),
      ...(r.ticks ? [...r.ticks.main, ...r.ticks.worker] : []),
    ].map((at) => at - r.start),
  );
  return Math.max(MIN_SPAN_MS, ...ends.map((ms) => ms * 1.04));
}

export interface LaneView {
  lane: Lane;
  /**
   * In percent of the bar. The text is how long it took, once it is over: at the end of the job,
   * or out of it, right after, if it doesn't fit or there are touches there. After a job the
   * clocks go on ticking: then there is no room out of it, and only the phrase says it.
   */
  jobs: { left: number; width: number; text: string; textOut: boolean }[];
  taps: { left: number; n: number }[];
  ticks: number[];
}

/** The two bars of a round. The touches go on main's: he is the one who has to answer them. */
export function lanesOf(round: Round, spanMs: number, now = 0): LaneView[] {
  const at = (ms: number) => ((ms - round.start) / spanMs) * 100;
  return (['main', 'worker'] as const).map((lane) => ({
    lane,
    jobs: round.jobs
      .filter((job) => job.lane === lane)
      .map((job) => {
        const left = at(job.from);
        const width = Math.max(0, at(job.to ?? now) - left);
        const end = left + width;
        const touched = lane === 'main' && round.taps.some((tap) => at(tap.at) > end - TEXT_FITS);
        const textOut = width < TEXT_FITS || (touched && end < 80);
        const text = job.to === null || (textOut && round.ticks) ? '' : tookText(job.to - job.from);
        return { left, width, text, textOut };
      }),
    taps: lane === 'main' ? round.taps.map((tap, i) => ({ left: at(tap.at), n: i + 1 })) : [],
    ticks: (round.ticks?.[lane] ?? []).map(at),
  }));
}

/** How long main had the box, in ms. */
export const busyMs = (round: Round): number =>
  round.jobs.filter((j) => j.lane === 'main').reduce((ms, j) => ms + (j.to ?? j.from) - j.from, 0);

/** What a round comes down to. */
export function roundText(round: Round): string {
  const ms = busyMs(round);
  if (round.ticks) return ms ? `${secs(ms)} sin un tic` : 'Los dos a la par';
  if (ms >= AT_ONCE_MS) return `${secs(ms)} sin contestarte`;
  if (round.jobs.some((job) => job.lane === 'main')) return 'Ocupado un instante';
  return round.taps.length ? 'Te contestó siempre' : 'Main estuvo libre';
}

/** Where that doesn't fit: just how long you waited, if you did. */
export function waitText(round: Round): string {
  const ms = busyMs(round);
  return ms >= AT_ONCE_MS ? secs(ms) : '';
}

/** Same job, same computer: this much of a difference is just noise. The two times are in sight. */
const ABOUT_THE_SAME = 1.1;

/** What the worker says about how long it took, compared to main with the same box. */
export function comparedToMain(workerMs: number, mainMs: number): string {
  const by = Math.max(workerMs / mainMs, mainMs / workerMs);
  if (by <= ABOUT_THE_SAME) return 'Tardé lo mismo que main.';
  const little = by < 2 ? 'un poco ' : '';
  return `Tardé ${little}${workerMs > mainMs ? 'más' : 'menos'} que main.`;
}
