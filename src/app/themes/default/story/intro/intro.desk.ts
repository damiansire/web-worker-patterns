/**
 * What waits for main and what he has already done, in the entry level. Every touch and every key
 * is a card that falls in his tray, and he does them one at a time, in the order they came. The
 * page only changes when he is done with the card. Pure logic: the drawing is in `intro.props.ts`.
 */
export type CardKind = 'heart' | 'key' | 'poke';

export interface NewCard {
  kind: CardKind;
  /** The letter that is drawn on it, for a key. */
  label?: string;
  /** What the field of the page says once main is done with it, for a key. */
  text?: string;
}
export interface Card extends NewCard {
  id: number;
}

export interface Desk {
  /** What waits, in order. */
  tray: readonly Card[];
  /** What main has in his hands. */
  doing: Card | null;
  /** How many he has done. */
  done: number;
  /** What the page shows: only what main already did. */
  likes: number;
  typed: string;
  lastId: number;
}

export const EMPTY_DESK: Desk = {
  tray: [],
  doing: null,
  done: 0,
  likes: 0,
  typed: '',
  lastId: 0,
};

export function arrive(desk: Desk, card: NewCard): Desk {
  const id = desk.lastId + 1;
  return { ...desk, lastId: id, tray: [...desk.tray, { ...card, id }] };
}

/** Main takes the first one. With something in his hands, he can't. */
export function take(desk: Desk): Desk {
  if (desk.doing || !desk.tray.length) return desk;
  const [doing, ...tray] = desk.tray;
  return { ...desk, doing, tray };
}

/** He is done with it: only now the page changes. */
export function finish(desk: Desk): Desk {
  const card = desk.doing;
  if (!card) return desk;
  return {
    ...desk,
    doing: null,
    done: desk.done + 1,
    likes: desk.likes + (card.kind === 'heart' ? 1 : 0),
    typed: card.text ?? desk.typed,
  };
}

/** Nothing waits any more, but what the page already shows stays. */
export function clear(desk: Desk): Desk {
  return { ...desk, tray: [], doing: null };
}

/** The card of a change in the field: the letter that came in, or what was done to it. */
export function keyCard(before: string, after: string): NewCard {
  const a = [...before];
  const b = [...after];
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (
    end < a.length - start &&
    end < b.length - start &&
    a[a.length - 1 - end] === b[b.length - 1 - end]
  ) {
    end++;
  }
  const added = b.slice(start, b.length - end);
  const label = !added.length ? '⌫' : added.length > 1 ? 'abc' : added[0] === ' ' ? '␣' : added[0];
  return { kind: 'key', label, text: after };
}

/** What fits in the field without scrolling it. */
export const MAX_LETTERS = 16;

/**
 * Five things at once: a word, letter by letter, and a heart. Done in any other order, the word
 * would come out wrong.
 */
export function burst(typed: string): readonly NewCard[] {
  const after = typed && !typed.endsWith(' ') ? `${typed} ` : typed;
  const start = after.length + 4 > MAX_LETTERS ? '' : after;
  return [
    ...[...'hola'].map((label, i) => ({
      kind: 'key' as const,
      label,
      text: start + 'hola'.slice(0, i + 1),
    })),
    { kind: 'heart' },
  ];
}

/**
 * How long a card takes him, against the usual: the first one slowly, a long line quickly. The
 * last ones go at their own pace again, so that they can be followed. If he comes `late`, with
 * all of them waiting since he took something heavy, he hurries.
 */
export function paceFor(desk: Pick<Desk, 'done' | 'tray'>, late = false): number {
  const waiting = desk.tray.length;
  if (!desk.done && waiting < 3) return 2.4;
  const pace = waiting > 5 ? Math.max(0.16, 0.76 - (waiting - 5) * 0.2) : 1 - (waiting - 1) * 0.06;
  return late ? pace * 0.6 : pace;
}

/** What is told while main is busy: how many of your touches wait. */
export function waitingLine(waiting: number): string {
  return waiting === 1
    ? 'Tu toque espera en la bandeja.'
    : `Ya son ${waiting} los que esperan en la bandeja.`;
}
