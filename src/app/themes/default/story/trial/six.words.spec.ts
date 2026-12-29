import { dealFor, fateOf, Given, Job, Place, PLACES } from './six.deal';
import * as words from './six.words';

const round = dealFor(1);
const [photo, sum, stars, again, sort, button] = round;
const trip = { ms: 0, totalMs: 40, queued: false };
const given = (job: Job, place: Place, stuckMs = 0): Given => ({ job, places: [place], stuckMs });
/** Every box, wherever it went, and with the page held for as long as main took. */
const lessons = [...round, { ...sort, again: true }].flatMap((job) =>
  PLACES.flatMap((place) => [0, 1712].map((ms) => words.lesson(given(job, place, ms)))),
);

const everything = [
  words.FIRST_LINE,
  words.SHOW_ME,
  words.NEXT_ROUND,
  words.BUSY_NOTE,
  words.WAIT_FOR_IT,
  words.NOT_YET,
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
  ...round.flatMap((job) =>
    PLACES.flatMap((place) =>
      [false, true].flatMap(
        (more) => words.comesBackFor(job, fateOf(job, place), more)?.text ?? [],
      ),
    ),
  ),
  words.closing({ well: 6, of: 6, stuckMs: 0 }),
  words.closing({ well: 4, of: 6, stuckMs: 1700 }),
  words.closing({ well: 4, of: 6, stuckMs: 0 }),
  words.closing({ well: 0, of: 6, stuckMs: 6100 }),
  words.closing({ well: 6, of: 6, stuckMs: 0 }, { well: 4, stuckMs: 3200 }),
  words.closing({ well: 6, of: 6, stuckMs: 0 }, { well: 6, stuckMs: 3200 }),
  ...lessons,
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

  it('of the box that held the page, it says for how long and where it goes', () => {
    expect(words.lesson(given(photo, 'main', 1712))).toBe(
      'La foto me trabó 1,7\xa0s. Esa es para el worker.',
    );
    expect(words.lesson(given(stars, 'main', 1712))).toContain('en pedazos');
    expect(words.lesson(given(again, 'main', 1712))).toContain('ya estaba hecha');
  });

  it('nobody is told to do what they ended up doing, however slow their device is', () => {
    const late: Given = { job: stars, places: ['worker', 'scissors'], stuckMs: 310 };
    expect(words.lesson(late)).toBe(words.lesson(given(stars, 'scissors')));
    expect(words.lesson(given(stars, 'scissors', 310))).not.toContain('trabaron');
    expect(words.lesson({ ...late, places: ['scissors', 'main'] })).toContain('trabaron');
  });

  it('what the worker says when he can not does not send the big one whole to main', () => {
    expect(words.comesBackFor(stars, 'no-page')?.text).toContain('de a poco');
    expect(words.comesBackFor(button, 'no-page')?.text).toBe('No veo la página. Eso es de main.');
  });

  it('with another box out, the worker says which one he can not do', () => {
    const said = [stars, button].map((job) => words.comesBackFor(job, 'no-page', true)?.text);
    expect(said).toEqual([
      'Con las estrellas no puedo: no veo la página.',
      'Con el botón no puedo: no veo la página.',
    ]);
  });

  it('whoever cut the photo is not told to give it to the worker', () => {
    expect(words.lesson(given(photo, 'scissors', 12))).not.toContain('worker');
    expect(words.lesson(given(photo, 'worker'))).toContain('worker');
  });

  it('the round ends with how it went, the worst mistake and the rule', () => {
    const all = [given(photo, 'main', 1712), given(sum, 'worker'), given(stars, 'main', 1650)];
    const said = words.ending({ well: 0, of: 3, stuckMs: 3362 }, all);
    expect(said.map(({ about }) => about)).toEqual([undefined, photo.id, undefined]);
    expect(said[0].sorry).toBe(true);
    expect(said.at(-1)?.text).toBe(words.THE_RULE);
  });

  it('compares a round with the best one, once there is one', () => {
    const score = { well: 5, of: 6, stuckMs: 0 };
    expect(words.record(score, null)).toBeNull();
    expect(words.record(score, { well: 4, stuckMs: 0 })).toMatchObject({ isNew: true });
    expect(words.closing(score, { well: 4, stuckMs: 0 })).toBe('¡Tu mejor vuelta! Antes, 4 de 6.');
    expect(words.closing(score, { well: 5, stuckMs: 3200 })).toContain('me trabaste 3,2\xa0s');
    expect(words.record(score, { well: 6, stuckMs: 0 })).toEqual({
      text: 'Tu mejor vuelta: 6 de 6',
      isNew: false,
    });
    expect(words.closing(score, { well: 6, stuckMs: 0 })).toBe(words.closing(score));
  });

  it('with everything in its place there is no mistake to talk about', () => {
    const said = words.ending({ well: 1, of: 1, stuckMs: 0 }, [given(photo, 'worker')]);
    expect(said).toHaveLength(2);
    expect(said[0].sorry).toBe(false);
  });

  it('with the photo, the worker lets it speak for itself', () => {
    expect(words.afterTrip(photo, 0, trip)).toBe('');
    expect(words.afterTrip(stars, 0, trip)).toBe('');
  });
});
