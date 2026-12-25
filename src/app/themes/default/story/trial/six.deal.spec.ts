import {
  bestFor,
  comesBack,
  dealFor,
  fateOf,
  Given,
  Job,
  PLACES,
  scoreOf,
  slotsOf,
  wellPlaced,
  worstOf,
} from './six.deal';

const ROUNDS = [1, 2, 3, 4, 5, 6];
const TRIES = [0, 0.2, 0.41, 0.63, 0.87, 0.999];
const deals = ROUNDS.flatMap((round) => TRIES.map((r) => dealFor(round, () => r)));

describe('who does each box', () => {
  it('every box can be done, and its best place always gets it done', () => {
    for (const job of deals.flat()) {
      expect(bestFor(job).length).toBeGreaterThan(0);
      for (const place of bestFor(job)) expect(comesBack(fateOf(job, place))).toBe(false);
    }
  });

  it('nobody gets stuck: main can do anything, even if it blocks the page', () => {
    for (const job of deals.flat()) expect(comesBack(fateOf(job, 'main'))).toBe(false);
  });

  it('the best place never blocks the page', () => {
    for (const job of deals.flat())
      for (const place of bestFor(job)) expect(fateOf(job, place)).not.toBe('stuck');
  });

  it('in the first round each place is, at least once, the only good one', () => {
    const only = dealFor(1)
      .map(bestFor)
      .filter((places) => places.length === 1);
    expect(new Set(only.flat())).toEqual(new Set(PLACES));
  });

  it('a worker does not see the page, and what is one piece can not be cut', () => {
    const [, sum, stars, , sort, button] = dealFor(1);
    expect(fateOf(stars, 'worker')).toBe('no-page');
    expect(fateOf(button, 'worker')).toBe('no-page');
    expect(fateOf(sort, 'scissors')).toBe('solid');
    expect(fateOf(sum, 'scissors')).toBe('tiny');
  });

  it('only what is already done goes in the trash', () => {
    for (const job of deals.flat())
      expect(fateOf(job, 'trash')).toBe(job.again ? 'binned' : 'needed');
  });
});

describe('the rounds', () => {
  it('always bring six boxes, and one of them asks for something already done', () => {
    for (const jobs of deals) {
      expect(jobs).toHaveLength(6);
      expect(jobs.filter((j) => j.again)).toHaveLength(1);
      expect(jobs.map((j) => j.id)).toEqual([0, 1, 2, 3, 4, 5]);
    }
  });

  it('the repeated one is the very same job, and comes when the page had time to have it', () => {
    for (const jobs of deals) {
      const at = jobs.findIndex((j) => j.again);
      const original = jobs.findIndex((j) => !j.again && j.slot === jobs[at].slot);
      expect(jobs[at]).toMatchObject({
        kind: jobs[original].kind,
        picture: jobs[original].picture,
      });
      expect(at - original).toBeGreaterThan(1);
    }
  });

  it('never have the same answer twice in a row: you have to look at every box', () => {
    for (const jobs of deals)
      for (let i = 1; i < jobs.length; i++)
        expect(bestFor(jobs[i])).not.toEqual(bestFor(jobs[i - 1]));
  });

  it('from the second on there are two different photos', () => {
    for (const jobs of deals.slice(TRIES.length)) {
      const photos = jobs.filter((j) => j.kind === 'photo' && !j.again).map((j) => j.picture);
      expect(new Set(photos).size).toBe(2);
    }
  });

  it('the page has a hole for each thing, and always its button', () => {
    for (const jobs of deals) {
      expect(slotsOf(jobs)).toContain('button');
      expect(new Set(slotsOf(jobs)).size).toBe(slotsOf(jobs).length);
    }
  });
});

describe('how it went', () => {
  const [photo, sum, , again] = dealFor(1);
  const given = (job: Job, places: Given['places'], stuckMs = 0): Given => ({
    job,
    places,
    stuckMs,
  });

  it('counts the ones that went to a good place at the first try', () => {
    expect(wellPlaced(given(photo, ['worker']))).toBe(true);
    expect(wellPlaced(given(photo, ['scissors']))).toBe(true);
    expect(wellPlaced(given(photo, ['trash', 'worker']))).toBe(false);
    expect(wellPlaced(given(sum, ['worker']))).toBe(false);
  });

  it('adds up how long the page was stuck, without what nobody can notice', () => {
    const score = scoreOf([
      given(photo, ['main'], 1700),
      given(sum, ['main'], 0.02),
      given(again, ['scissors'], 14),
    ]);
    expect(score).toEqual({ well: 1, of: 3, stuckMs: 1700 });
  });

  it('the mistake to talk about is the one that held the page for the longest', () => {
    const heavy = given(again, ['main'], 1650);
    expect(worstOf([given(photo, ['main'], 1600), given(sum, ['worker']), heavy])).toBe(heavy);
  });

  it('if nothing held it, it is the first one that came down, whenever it was done', () => {
    const first = given(photo, ['trash', 'worker']);
    // In pieces main holds the page for an instant that nobody can notice.
    expect(worstOf([given(again, ['scissors'], 14), first, given(sum, ['worker'])])).toBe(first);
  });

  it('with everything in its place there is none', () => {
    expect(worstOf([given(photo, ['worker']), given(sum, ['main'])])).toBeNull();
  });
});
