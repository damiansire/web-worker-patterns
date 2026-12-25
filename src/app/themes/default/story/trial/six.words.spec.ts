import { dealFor } from './six.deal';
import * as words from './six.words';

const [photo, sum, stars, again, , button] = dealFor(1);
const trip = { ms: 0, totalMs: 40, queued: false };

const everything = [
  words.FIRST_LINE,
  words.NEXT_ROUND,
  words.BUSY_NOTE,
  words.WAIT_FOR_IT,
  words.READY,
  words.THE_RULE,
  words.WORKER_BROKE,
  words.BINNED,
  words.afterStuck(photo, 1712, 0),
  words.afterStuck(photo, 1712, 3),
  words.afterStuck(again, 1712, 0),
  words.afterQuick(sum, 5),
  words.afterQuick(button, 0),
  ...[0, 1, 2].map((before) => words.whileAway(photo, before)),
  ...[sum, again].map((job) => words.whileAway(job)),
  ...[photo, again].map(words.whileCut),
  words.afterTrip(sum, 5, trip),
  words.afterTrip(sum, 5, { ...trip, queued: true, totalMs: 1430 }),
  words.afterTrip(again, 0, trip),
  ...Object.values(words.COMES_BACK).map((back) => back.text),
  words.closing({ well: 6, of: 6, stuckMs: 0 }),
  words.closing({ well: 4, of: 6, stuckMs: 1700 }),
  words.closing({ well: 4, of: 6, stuckMs: 0 }),
];

describe('what is said in "Seis cajas"', () => {
  it('fits in a bubble: one idea, twelve words at most', () => {
    for (const line of everything) expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(12);
  });

  it('nobody says that main is frozen: he is busy', () => {
    for (const line of everything) expect(line).not.toMatch(/congel/i);
  });

  it('says what was measured', () => {
    expect(words.afterStuck(photo, 1712, 0)).toContain('1,7\xa0s');
    expect(words.afterStuck(photo, 1712, 3)).toContain('3 veces');
    expect(words.afterTrip(sum, 5, { ms: 0, totalMs: 1430, queued: true })).toContain('1,4\xa0s');
  });

  it('the worker says the trip was longer than the sum only if it was', () => {
    expect(words.afterTrip(sum, 5, { ms: 0.01, totalMs: 30, queued: false })).toContain(
      'Tardé más',
    );
    expect(words.afterTrip(sum, 5, { ms: 30, totalMs: 40, queued: false })).toBe('Da 5.');
  });

  it('with the photo, the worker lets it speak for itself', () => {
    expect(words.afterTrip(photo, 0, trip)).toBe('');
    expect(words.afterTrip(stars, 0, trip)).toBe('');
  });
});
