import { BEAT_MS, Heartbeat, isStory, stuckFor } from './story.tally';

/** A beat that came `late` ms late, right after touching something. */
const beat = (late: number, more: Partial<Heartbeat> = {}): Heartbeat => ({
  last: 10_000,
  now: 10_000 + BEAT_MS + late,
  touchedAt: 9_000,
  loadingUntil: 0,
  ...more,
});

describe('how long the page was stuck', () => {
  it('counts what the beat was late, not the beat itself', () => {
    expect(stuckFor(beat(1200))).toBe(1200);
  });

  it('is zero when nobody would notice', () => {
    expect(stuckFor(beat(0))).toBe(0);
    expect(stuckFor(beat(120))).toBe(0);
  });

  it('is zero when the computer slept', () => {
    expect(stuckFor(beat(90_000))).toBe(0);
  });

  it('is zero while a screen loads', () => {
    expect(stuckFor(beat(900, { loadingUntil: 10_500 }))).toBe(0);
    expect(stuckFor(beat(900, { loadingUntil: 9_900 }))).toBe(900);
  });

  it('is zero if the player had not touched anything', () => {
    expect(stuckFor(beat(900, { touchedAt: 1_000 }))).toBe(0);
    expect(stuckFor(beat(900, { touchedAt: -Infinity }))).toBe(0);
  });
});

describe('what counts for the story', () => {
  it('is everything but the trials', () => {
    expect(isStory('/t/default')).toBe(true);
    expect(isStory('/t/default/nivel/1')).toBe(true);
    expect(isStory('/t/default/prueba/seis-cajas')).toBe(false);
  });
});
