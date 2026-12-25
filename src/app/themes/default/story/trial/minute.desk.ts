/**
 * "Un minuto": what is on the desk of the player, and what the page shows. Whatever is touched on
 * the page falls on the desk as a card, and the page only changes once that card is done. Pure
 * logic: when each thing comes is in `minute.play.ts`.
 */

/** The parts of the page that do something. */
export type Part = 'heart' | 'field' | 'count';

/** What somebody does on the page. */
export type Touch =
  | { kind: 'heart' }
  /** `label` is drawn on the card, and `letters` go to the field. */
  | { kind: 'key'; label: string; letters: string }
  /** Where there is nothing to press. */
  | { kind: 'poke' };

export type NewCard = Touch | { kind: 'huge' } | { kind: 'answer'; total: number };
export type Card = NewCard & {
  id: number;
  /** The player touched the page: the story doesn't wait for this one. */
  mine?: boolean;
};

export interface PageView {
  likes: number;
  typed: string;
  /** How many primes there are, once somebody counted them. */
  total: number | null;
  /** The button was pressed, and the page still owes the answer. */
  asked: boolean;
}

export const BLANK: PageView = { likes: 0, typed: '', total: null, asked: false };

const HEART: Touch = { kind: 'heart' };
const key = (letters: string): Touch => ({ kind: 'key', label: letters.trim(), letters });

/**
 * Everything the visitor does, in order. They write "hola"; the page stops answering halfway
 * through, so they ask, and when it comes back they say so.
 */
const VISIT: readonly Touch[] = [
  HEART,
  key('h'),
  key('o'),
  key('l'),
  key('a'),
  key('?'),
  HEART,
  key('?'),
  HEART,
  key(' :)'),
];

/** The one number `n`, from 0. After the last one, they only give hearts. */
export const visitAt = (n: number): Touch => VISIT[n] ?? HEART;

/** How many come, one at a time, before the first huge one. */
export const WARM_UP = 4;
/** How many wait, at most, while the player has it. */
export const PILE = 5;
/** What the player touches also falls on the desk, as long as there is room. */
export const ROOM = 8;
/** The huge one takes this many taps: one prime each. */
export const TAPS = 14;

/** Where the card came from, and where it goes when it is done. */
export function partOf(card: NewCard): Part | null {
  if (card.kind === 'heart') return 'heart';
  if (card.kind === 'key') return 'field';
  return card.kind === 'poke' ? null : 'count';
}

/** What the page shows once that card is done. */
export function donePage(page: PageView, card: NewCard): PageView {
  switch (card.kind) {
    case 'heart':
      return { ...page, likes: page.likes + 1 };
    case 'key':
      return { ...page, typed: page.typed + card.letters };
    case 'huge':
      return { ...page, asked: false, total: TAPS };
    case 'answer':
      return { ...page, asked: false, total: card.total };
    case 'poke':
      return page;
  }
}

/** The first `count` primes: 2, 3, 5, 7... */
export function firstPrimes(count: number): number[] {
  const primes: number[] = [];
  for (let n = 2; primes.length < count; n++) {
    if (primes.every((prime) => n % prime)) primes.push(n);
  }
  return primes;
}

/** After how many taps on the huge one does the visitor touch again, for the time number `n`. */
export const tapsBefore = (n: number): number => 1 + Math.floor(n * 2.5);
