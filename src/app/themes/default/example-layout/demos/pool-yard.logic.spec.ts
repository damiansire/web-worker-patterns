import { give, pileOf } from '../../../../core/domain/box-round';
import { placesOf } from './pool-yard.logic';

/** How high each one is, when a worker gets so many of the eight. */
const tower = (boxes: number) =>
  placesOf(Array.from({ length: boxes }, () => 1).reduce(give, pileOf(Array(8).fill(1))))
    .slice(0, boxes)
    .map(({ up }) => up);

describe('where each box of the yard goes', () => {
  it('in the line, in order, and they move up when one leaves', () => {
    const pile = pileOf([1, 1, 1]);
    expect(placesOf(pile).map(({ turn }) => turn)).toEqual([0, 1, 2]);
    expect(placesOf(give(pile, 4)).map(({ turn }) => turn)).toEqual([0, 0, 1]);
  });

  it('with a worker, one on top of the other', () => {
    expect(tower(1)).toEqual([0]);
    expect(tower(2)).toEqual([0, 1]);
  });

  it('a tower of eight is not taller than one of two: they get closer', () => {
    expect(tower(3)).toEqual([0, 0.5, 1]);
    expect(tower(8).at(-1)).toBeCloseTo(1);
    expect(new Set(tower(8)).size).toBe(8);
  });
});
