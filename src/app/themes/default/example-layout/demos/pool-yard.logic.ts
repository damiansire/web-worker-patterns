import { Box, lineOf, Pile, stackOf } from '../../../../core/domain/box-round';

/** Where a box goes: in the line, its turn; with a worker, its place in the tower. */
export interface Place {
  box: Box;
  /** 0: the next to go. */
  turn: number;
  /** From the floor, in boxes. */
  up: number;
  /** From the middle, in boxes: a tower of many is not straight. */
  side: number;
  /** What is in front of what: what they have, the first to go closest; and then the line. */
  layer: number;
}

/** A tower is never taller than this, in boxes: with more in it, they get closer. */
const TALL = 2;

/** All of them, in the order they were given. */
export function placesOf(pile: Pile): Place[] {
  const line = lineOf(pile);
  return pile.map((box) => {
    if (box.worker === null) return { box, turn: line.indexOf(box), up: 0, side: 0, layer: 0 };
    const tower = stackOf(pile, box.worker);
    const i = tower.indexOf(box);
    const step = Math.min(1, (TALL - 1) / Math.max(1, tower.length - 1));
    const side = step < 1 ? ((i % 3) - 1) * 0.08 : 0;
    return { box, turn: 0, up: i * step, side, layer: pile.length - i };
  });
}
