import type { Picture } from '../../../../core/domain/workers/photo.pictures';

/**
 * "Un minuto": what is on the desk of the player, and what the page shows. Whatever is touched on
 * the page falls on the desk as a card, and the page only changes once that card is done. Pure
 * logic: when each thing comes is in `minute.play.ts`.
 */

/** The parts of the page that do something. */
export type Part = 'heart' | 'field' | 'photo';

/** What somebody does on the page. */
export type Touch =
  | { kind: 'heart' }
  /** `label` is drawn on the card, and `letters` go to the field. A space has nothing to read on it. */
  | { kind: 'key'; label: string; letters: string }
  /** Where there is nothing to press. */
  | { kind: 'poke' };

/** The huge one is an old photo to be fixed, and the answer is that photo once somebody fixed it. */
export type NewCard = Touch | { kind: 'huge' | 'answer'; picture: Picture };
export type Card = NewCard & {
  id: number;
  /** The player touched the page: the story doesn't wait for this one. */
  mine?: boolean;
};

export interface PageView {
  likes: number;
  typed: string;
  /** How many of its photos are already fixed: they go in order. */
  fixed: number;
  /** The button of the next one was pressed, and the page still owes it. */
  asked: boolean;
}

export const BLANK: PageView = { likes: 0, typed: '', fixed: 0, asked: false };

/** The old photos of the page: one for the player, one for the violet hand and one for main. */
export const PHOTOS: readonly Picture[] = ['beach', 'camp', 'cake'];

const HEART: Touch = { kind: 'heart' };
export const key = (letters: string): Touch => ({ kind: 'key', label: letters.trim(), letters });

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
/** The huge one takes this many taps: each one fixes a strip. */
export const TAPS = 14;

/** Where the card came from, and where it goes when it is done. */
export function partOf({ kind }: Pick<NewCard, 'kind'>): Part | null {
  if (kind === 'heart') return 'heart';
  if (kind === 'key') return 'field';
  return kind === 'poke' ? null : 'photo';
}

/** What the page shows once that card is done. */
export function donePage(page: PageView, card: NewCard): PageView {
  switch (card.kind) {
    case 'heart':
      return { ...page, likes: page.likes + 1 };
    case 'key':
      return { ...page, typed: page.typed + card.letters };
    case 'huge':
    case 'answer':
      return { ...page, asked: false, fixed: page.fixed + 1 };
    case 'poke':
      return page;
  }
}

/** What fits in the field of the smallest page. */
const FIELD = 16;
/** As any field, with more than what fits it shows the end. */
export const lastTyped = (typed: string): string => [...typed].slice(-FIELD).join('');

/** After how many taps on the huge one does the visitor touch again, for the time number `n`. */
export const tapsBefore = (n: number): number => 1 + Math.floor(n * 2.5);
