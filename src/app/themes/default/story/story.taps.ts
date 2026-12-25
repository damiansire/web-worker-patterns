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
 * is for how many more there were. The ones that waited the most are always there. With the box
 * whole they are the first ones; in pieces, they can be any.
 */
export function tapRows(round: Round, fullMs: number, lines = 5): { rows: TapRow[]; more: number } {
  // With main free there was no wait. With main busy there was one, even if it was short.
  const free = !round.pieces && longestMs(round) < AT_ONCE_MS;
  const all = round.taps.map((tap, i) => ({
    n: i + 1,
    wait: waitOf(tap),
    share: Math.min(1, Math.max(0, waitOf(tap) / fullMs)),
    text: free && waitOf(tap) < AT_ONCE_MS ? 'al toque' : tookText(waitOf(tap)),
  }));
  const fit = all.length > lines ? lines - 1 : lines;
  const shown = round.pieces ? [...all].sort((a, b) => b.wait - a.wait) : all;
  const rows = shown
    .slice(0, fit)
    .sort((a, b) => a.n - b.n)
    .map(({ n, share, text }) => ({ n, share, text }));
  return { rows, more: all.length - rows.length };
}

export type Lane = 'main' | 'worker';
/** Who can have a box: with a clock each, the two of them, or another worker. */
export type Doer = Lane | 'other';

/** Ticks that fit in a row of lamps: after the last one, a clock is over. */
export const LAMPS = 8;

/** One go at the box: who had it and when, and the touches that main got meanwhile. */
export interface Round {
  start: number;
  /** `to` is null while they are still at it. */
  jobs: readonly { lane: Doer; from: number; to: number | null }[];
  /** How many pieces the box was cut into: there will be one job for each. */
  pieces?: number;
  taps: readonly Tap[];
  /** When the clock of each thread ticked, if they had one. */
  ticks?: Readonly<Record<Lane, readonly number[]>>;
  /** How long it was on pause, in ms: in its times, that doesn't exist. */
  rested?: number;
  /**
   * It was on pause with a worker at the box. The two clocks stop, but nobody can stop him halfway:
   * how long a clock was silent says nothing about who had the box.
   */
  spoiled?: boolean;
}

/**
 * The bars draw at least this much time: a short job looks short, and after the box of main there
 * is room to write how long it took. In pieces it takes a little longer.
 */
const MIN_SPAN_MS = 3400;
const MIN_SPAN_IN_PIECES_MS = 3900;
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
  const least = rounds.some((r) => r.pieces) ? MIN_SPAN_IN_PIECES_MS : MIN_SPAN_MS;
  return Math.max(least, ...ends.map((ms) => ms * 1.04));
}

export interface LaneView {
  lane: Doer;
  /** In percent of the bar. */
  jobs: { left: number; width: number }[];
  /**
   * How long it took, once it is over, from its first piece to its last: at the end of the job,
   * or `out` of it, right after, if it doesn't fit or there are touches there. After a job the
   * clocks go on ticking: then there is no room out of it, and only the phrase says it.
   */
  took: { left: number; width: number; text: string; out: boolean } | null;
  taps: { left: number; n: number }[];
  ticks: number[];
}

/**
 * The bars of a round: main's and the worker's, and another one if somebody else had a box. The
 * touches go on main's: he is the one who has to answer them.
 */
export function lanesOf(round: Round, spanMs: number, now = 0): LaneView[] {
  const at = (ms: number) => ((ms - round.start) / spanMs) * 100;
  const tookOf = (lane: Doer): LaneView['took'] => {
    const jobs = round.jobs.filter((job) => job.lane === lane);
    const [from, to] = [jobs[0]?.from, jobs.at(-1)?.to];
    if (from === undefined || typeof to !== 'number') return null;
    if (round.pieces && jobs.length < round.pieces) return null;
    const left = at(from);
    const width = at(to) - left;
    const end = left + width;
    const touched = lane === 'main' && round.taps.some((tap) => at(tap.at) > end - TEXT_FITS);
    const out = width < TEXT_FITS || (touched && end < 80);
    return out && round.ticks ? null : { left, width, text: tookText(to - from), out };
  };
  const others = round.jobs.some((job) => job.lane === 'other') ? (['other'] as const) : [];
  return (['main', 'worker', ...others] as const).map((lane) => ({
    lane,
    jobs: round.jobs
      .filter((job) => job.lane === lane)
      .map((job) => ({
        left: at(job.from),
        width: Math.max(0, at(job.to ?? now) - at(job.from)),
      })),
    took: tookOf(lane),
    taps: lane === 'main' ? round.taps.map((tap, i) => ({ left: at(tap.at), n: i + 1 })) : [],
    ticks: (lane === 'other' ? [] : (round.ticks?.[lane] ?? [])).map(at),
  }));
}

/** The longest main was without looking at his tray: all of the box, or its longest piece. */
export const longestMs = (round: Round): number =>
  Math.max(0, ...round.jobs.map((j) => (j.lane === 'main' ? (j.to ?? j.from) - j.from : 0)));

/** They tick every half a second: with less than this in between, nobody can say that one stopped. */
const A_TICK_IS_MISSING_MS = 750;

/** While somebody had the box, the longest that one of the clocks went without a tick. */
export function silentMs({ jobs, ticks }: Round): number {
  const longest = [ticks?.main ?? [], ticks?.worker ?? []].flatMap((clock) =>
    jobs.map(({ from, to }) => {
      const end = Math.min(to ?? from, clock.length < LAMPS ? Infinity : clock[LAMPS - 1]);
      const heard = [from, ...clock.filter((at) => at > from && at < end), end];
      return Math.max(...heard.slice(1).map((at, i) => at - heard[i]));
    }),
  );
  const ms = Math.max(0, ...longest);
  return ms < A_TICK_IS_MISSING_MS ? 0 : ms;
}

/** What a round comes down to. */
export function roundText(round: Round): string {
  if (round.spoiled) return 'Hubo una pausa';
  if (round.ticks) {
    const silent = silentMs(round);
    return silent ? `${secs(silent)} sin un tic` : 'Los dos a la par';
  }
  const ms = longestMs(round);
  if (ms >= AT_ONCE_MS) return `${secs(ms)} sin contestarte`;
  if (round.pieces) return round.taps.length ? 'Te contestó seguido' : 'Main estuvo atento';
  if (round.jobs.some((job) => job.lane === 'main')) return 'Ocupado un instante';
  return round.taps.length ? 'Te contestó siempre' : 'Main estuvo libre';
}

/** Where that doesn't fit: just how long you waited, or a clock did, if it was so. */
export function waitText(round: Round): string {
  if (round.spoiled) return '';
  const ms = round.ticks ? silentMs(round) : longestMs(round);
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
