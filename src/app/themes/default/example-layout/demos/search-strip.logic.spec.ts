import { finish, NEW_ROUND, Round, typeIn } from '../../../../core/domain/search-round';
import { blocksOf, keysOf, lengthOf, waitOn } from './search-strip.logic';

const FULL = 4000;
const typed = (...texts: string[]): Round =>
  texts.reduce((round, text, i) => typeIn(round, text, i * 100, 'all'), NEW_ROUND);

describe('the strip of a round of searches', () => {
  it('a search takes on the strip what it took, and the one that is going on grows', () => {
    const round = finish(typed('n', 'na', 'nar'), [], 800);
    expect(blocksOf(round, 1000, FULL)).toEqual([
      { text: 'n', left: 0, width: 20, yours: false },
      { text: 'na', left: 20, width: 5, yours: false },
    ]);
    expect(lengthOf(round, 1000)).toBe(1000);
  });

  it('only the search for the last thing typed is yours', () => {
    const over = ['n', 'na'].reduce(
      (round, _, i) => finish(round, [], 500 * (i + 1)),
      typed('n', 'na'),
    );
    expect(blocksOf(over, 9999, FULL).map(({ yours }) => yours)).toEqual([false, true]);
    expect(blocksOf(typed('n', ''), 100, FULL)[0].yours).toBe(false);
  });

  it('each key is where it was pressed', () => {
    expect(keysOf(typed('n', 'na', 'n', 'nu'), FULL)).toEqual([
      { key: 'n', left: 0 },
      { key: 'a', left: 2.5 },
      { key: '←', left: 5 },
      { key: 'u', left: 7.5 },
    ]);
  });

  it('the wait goes from the last letter to its answer, or to now', () => {
    const round = finish(typed('n', 'na'), [], 500);
    expect(waitOn(round, 700, FULL)).toEqual({ left: 2.5, width: 15 });
    expect(waitOn(finish(round, [], 900), 9999, FULL)).toEqual({ left: 2.5, width: 20 });
  });

  it('with nobody counting the time, what is not over measures nothing', () => {
    expect(waitOn(typed('n', 'na'), 0, FULL).width).toBe(0);
    expect(blocksOf(finish(typed('n', 'na'), [], 500), 0, FULL)[1].width).toBe(0);
  });

  it('with nothing typed there is nothing to draw', () => {
    expect(blocksOf(NEW_ROUND, 0, FULL)).toEqual([]);
    expect(lengthOf(NEW_ROUND, 50)).toBe(0);
  });
});
