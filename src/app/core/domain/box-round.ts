/** A job in a closed box: how heavy it is, nobody knows until a worker opens it. */
export interface Box {
  id: number;
  /** How much work it is: one of 5 takes five times what one of 1 does. */
  weight: number;
  /** Who has it, from 1 on. Null: it is still in the line. */
  worker: number | null;
  /** When that worker opened it, and when it finished it, in ms from the start of the round. */
  from: number | null;
  to: number | null;
}

/** All the boxes of a round, in the order of the line. */
export type Pile = readonly Box[];

export const pileOf = (weights: readonly number[]): Pile =>
  weights.map((weight, i) => ({ id: i + 1, weight, worker: null, from: null, to: null }));

/** The ones nobody has yet: the first is the next to go. */
export const lineOf = (pile: Pile): Pile => pile.filter(({ worker }) => worker === null);

/** Everything a worker has: what it did, what it is doing and what waits for it. */
export const stackOf = (pile: Pile, worker: number): Pile =>
  pile.filter((box) => box.worker === worker);

/** What a worker has open right now. */
export const openBox = (pile: Pile, worker: number): Box | undefined =>
  stackOf(pile, worker).find(({ from, to }) => from !== null && to === null);

/** The next in the line goes to that worker. */
export function give(pile: Pile, worker: number): Pile {
  return change(pile, lineOf(pile)[0], { worker });
}

/** That worker opens the next one of its own, if there is any left. */
export function open(pile: Pile, worker: number, at: number): Pile {
  const next = stackOf(pile, worker).find(({ from }) => from === null);
  return change(pile, next, { from: at });
}

/** That worker finished the one it had open. */
export function finish(pile: Pile, worker: number, at: number): Pile {
  return change(pile, openBox(pile, worker), { to: at });
}

/** How long the whole pile took. Null: something is still left to do. */
export function tookOf(pile: Pile): number | null {
  return pile.length && pile.every(({ to }) => to !== null) ? lastOf(pile) : null;
}

/** When a worker was left with nothing to do: 0 if it never got a box. Null: it still has some. */
export function freeAt(pile: Pile, worker: number): number | null {
  const own = stackOf(pile, worker);
  return own.some(({ to }) => to === null) ? null : lastOf(own);
}

/** Of a team of so many, the ones with nothing left to do, from the first who got there. */
export function freeOnes(pile: Pile, team: number): number[] {
  return Array.from({ length: team }, (_, i) => i + 1)
    .filter((worker) => freeAt(pile, worker) !== null)
    .sort((a, b) => freeAt(pile, a)! - freeAt(pile, b)!);
}

const lastOf = (boxes: Pile) => Math.max(0, ...boxes.map(({ to }) => to ?? 0));

function change(pile: Pile, which: Box | undefined, what: Partial<Box>): Pile {
  return which ? pile.map((box) => (box === which ? { ...box, ...what } : box)) : pile;
}
