import {
  finish,
  freeAt,
  freeOnes,
  give,
  lineOf,
  open,
  openBox,
  Pile,
  pileOf,
  stackOf,
  tookOf,
} from './box-round';

const ids = (boxes: Pile) => boxes.map(({ id }) => id);

/** Four boxes given like that, and each worker doing its own, one after the other. */
function worked(weights: readonly number[], hands: readonly number[]): Pile {
  let pile = hands.reduce(give, pileOf(weights));
  for (const worker of new Set(hands)) {
    let at = 0;
    for (const { weight } of stackOf(pile, worker)) {
      pile = finish(open(pile, worker, at), worker, at + weight);
      at += weight;
    }
  }
  return pile;
}

describe('box round', () => {
  it('every box starts in the line, closed', () => {
    const pile = pileOf([5, 1, 1]);
    expect(ids(lineOf(pile))).toEqual([1, 2, 3]);
    expect(pile.every(({ from, to }) => from === null && to === null)).toBe(true);
  });

  it('the next in the line goes to whoever it is given', () => {
    const pile = give(give(pileOf([1, 1, 1]), 2), 2);
    expect(ids(stackOf(pile, 2))).toEqual([1, 2]);
    expect(ids(lineOf(pile))).toEqual([3]);
  });

  it('with nothing in the line there is nothing to give', () => {
    const pile = give(pileOf([1]), 1);
    expect(give(pile, 2)).toBe(pile);
  });

  it('a worker does its own one at a time, in the order they were given', () => {
    let pile = open([1, 1].reduce(give, pileOf([5, 1])), 1, 0);
    expect(openBox(pile, 1)?.id).toBe(1);
    pile = open(finish(pile, 1, 50), 1, 50);
    expect(openBox(pile, 1)?.id).toBe(2);
    pile = open(finish(pile, 1, 60), 1, 60);
    expect(openBox(pile, 1)).toBeUndefined();
    expect(pile.map(({ from, to }) => [from, to])).toEqual([
      [0, 50],
      [50, 60],
    ]);
  });

  it('the pile takes as long as the last one to end', () => {
    expect(tookOf(pileOf([1, 1]))).toBeNull();
    expect(tookOf(give(pileOf([1]), 1))).toBeNull();
    expect(tookOf(worked([5, 1, 1, 5], [1, 2, 2, 1]))).toBe(10);
  });

  it('says who was left with nothing to do, and since when', () => {
    const pile = worked([5, 1, 1, 5], [1, 2, 2, 1]);
    expect(freeAt(pile, 1)).toBe(10);
    expect(freeAt(pile, 2)).toBe(2);
    expect(freeAt(pile, 3)).toBe(0);
    expect(freeOnes(pile, 3)).toEqual([3, 2, 1]);
    expect(freeOnes(open(give(pileOf([1]), 1), 1, 0), 2)).toEqual([2]);
  });
});
