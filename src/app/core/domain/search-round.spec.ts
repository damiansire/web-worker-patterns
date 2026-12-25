import { finish, Keep, NEW_ROUND, Round, typeIn, waitOf } from './search-round';

const LETTER = 150;
const SEARCH = 500;
const WORD = 'naranja';

/** Types the word at a steady pace, to a worker that takes the same for every search. */
function play(keep: Keep, letter = LETTER): Round {
  let round = NEW_ROUND;
  const finishUntil = (time: number) => {
    while (round.doing !== null && round.since + SEARCH <= time) {
      round = finish(round, [], round.since + SEARCH);
    }
  };
  for (let i = 0; i < WORD.length; i++) {
    finishUntil(i * letter);
    round = typeIn(round, WORD.slice(0, i + 1), i * letter, keep);
  }
  finishUntil(Infinity);
  return round;
}
const searched = (round: Round) => round.done.map(({ text }) => text);
const waiting = (round: Round) => round.waiting.map(({ text }) => text);

describe('a round of searches', () => {
  it('keeping all of them, each letter is looked for, in order, and yours is the last', () => {
    const round = play('all');
    expect(searched(round)).toEqual(['n', 'na', 'nar', 'nara', 'naran', 'naranj', 'naranja']);
    expect(waitOf(round)).toBe(7 * SEARCH - 6 * LETTER);
  });

  it('keeping the last one, the ones in the middle never leave', () => {
    const round = play('last');
    expect(searched(round)).toEqual(['n', 'nara', 'naranja']);
    expect(waitOf(round)).toBe(3 * SEARCH - 6 * LETTER);
  });

  it('typing slowly nothing piles up, and both are the same', () => {
    expect(play('all', SEARCH)).toEqual(play('last', SEARCH));
    expect(waitOf(play('all', SEARCH))).toBe(SEARCH);
  });

  it('while the worker is busy, the line grows or its only place changes hands', () => {
    const typed = (keep: Keep) =>
      ['n', 'na', 'nar'].reduce((round, text, i) => typeIn(round, text, i, keep), NEW_ROUND);
    expect(typed('all').doing).toBe('n');
    expect(waiting(typed('all'))).toEqual(['na', 'nar']);
    expect(typed('last').doing).toBe('n');
    expect(waiting(typed('last'))).toEqual(['nar']);
    expect(waitOf(typed('last'))).toBeNull();
  });

  it('an empty box asks for nothing: it only gives up what main still had', () => {
    const emptied = (keep: Keep) =>
      ['n', 'na', ''].reduce((round, text, i) => typeIn(round, text, i, keep), NEW_ROUND);
    expect(waiting(emptied('last'))).toEqual([]);
    expect(waiting(emptied('all'))).toEqual(['na']); // what was sent cannot come back
    expect(typeIn(NEW_ROUND, '', 0, 'all').doing).toBeNull();
  });

  it('an answer that nobody waits for changes nothing', () => {
    expect(finish(NEW_ROUND, ['nube'], 9)).toBe(NEW_ROUND);
  });
});
