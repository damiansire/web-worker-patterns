import { Round } from '../../../../core/domain/search-round';

/** What a strip shows from side to side, in ms, so two of them can be compared. */
export const STRIP_MS = 4000;

/** Something that lasted, on the strip. The places are in percent of its width. */
export interface Stretch {
  left: number;
  width: number;
}
export interface Block extends Stretch {
  text: string;
  /** It is for the last thing typed: the only one that is still wanted. */
  yours: boolean;
}

const stretch = (from: number, to: number, full: number): Stretch => ({
  left: (from / full) * 100,
  width: (Math.max(0, to - from) / full) * 100,
});

/** How long the round is so far, in ms. `now`: since its first letter. */
export function lengthOf({ done, doing }: Round, now: number): number {
  return doing === null ? (done.at(-1)?.to ?? 0) : now;
}

/** What the worker did, one search after the other, and what it is doing. */
export function blocksOf(round: Round, now: number, full: number): Block[] {
  const { typed, done, doing, since } = round;
  const wanted = typed.at(-1)?.text;
  const all = doing === null ? done : [...done, { text: doing, from: since, to: now }];
  return all.map(({ text, from, to }, i) => ({
    text,
    ...stretch(from, to, full),
    yours: i === all.length - 1 && text === wanted,
  }));
}

/** Each key where it was pressed. */
export function keysOf({ typed }: Round, full: number): { key: string; left: number }[] {
  return typed.map(({ text, at }, i) => ({
    key: text.length > (typed[i - 1]?.text.length ?? 0) ? text.slice(-1) : '←',
    left: (at / full) * 100,
  }));
}

/** From the last letter to its answer. If it is still on its way, to now. */
export function waitOn(round: Round, now: number, full: number): Stretch {
  return stretch(round.typed.at(-1)?.at ?? 0, lengthOf(round, now), full);
}
