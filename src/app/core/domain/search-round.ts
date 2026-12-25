/** What main does with the letters that are typed while the worker is busy. */
export type Keep = 'all' | 'last';

/** What the box said, and since when. */
export interface Typed {
  text: string;
  at: number;
}

/** A search the worker finished, and what it found. */
export interface Search {
  text: string;
  things: readonly string[];
  from: number;
  to: number;
}

/**
 * A word being typed and everything that is looked for because of it. Every time is in ms from
 * the first letter.
 */
export interface Round {
  typed: readonly Typed[];
  done: readonly Search[];
  /** What the worker is looking for, since when, and what comes after it. */
  doing: string | null;
  since: number;
  waiting: readonly Typed[];
}

export const NEW_ROUND: Round = { typed: [], done: [], doing: null, since: 0, waiting: [] };

/**
 * Something else was typed. If the worker is free it starts right away. If not, keeping all of
 * them it goes to the end of the line; keeping the last one, it takes the place of whichever was
 * waiting. An empty box asks for nothing.
 */
export function typeIn(round: Round, text: string, at: number, keep: Keep): Round {
  const key = { text, at };
  const typed = [...round.typed, key];
  const kept = keep === 'all' ? round.waiting : [];
  if (!text) return { ...round, typed, waiting: kept };
  if (round.doing === null) return { ...round, typed, doing: text, since: at };
  return { ...round, typed, waiting: [...kept, key] };
}

/** The worker finished what it had, and goes on with the next one. */
export function finish(round: Round, things: readonly string[], at: number): Round {
  if (round.doing === null) return round;
  const [next, ...waiting] = round.waiting;
  const found = { text: round.doing, things, from: round.since, to: at };
  const done = [...round.done, found];
  return { ...round, done, doing: next?.text ?? null, since: at, waiting };
}

/** How long whoever typed waited for theirs, from their last letter. Null: it did not come yet. */
export function waitOf({ typed, done, doing }: Round): number | null {
  const last = done.at(-1);
  return last && doing === null ? last.to - typed.at(-1)!.at : null;
}
