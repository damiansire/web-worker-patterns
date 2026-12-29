import { INTRO_ID, LEVELS, MINUTE_ID, SIX_ID } from './story.levels';
import { BUILD_ID, ONE_MORE_ID } from './story.next-step';
import { screenOf } from './story.screens';

describe('which screen opens with each id', () => {
  it('three levels have their own, and so does what comes after them; the others with a scene are played on the same one, and the rest is read', () => {
    const own = new Map([
      [MINUTE_ID, 'minute'],
      [INTRO_ID, 'intro'],
      [SIX_ID, 'six'],
    ]);
    for (const [id, screen] of own) expect(screenOf(id)).toBe(screen);
    for (const id of [ONE_MORE_ID, BUILD_ID]) expect(screenOf(id)).toBe('finale');
    expect(screenOf('nobody-knows-this-one')).toBe('lesson');
    for (const { id, scene } of LEVELS) {
      if (own.has(id)) continue;
      expect([id, screenOf(id)]).toEqual([id, scene ? 'stage' : 'lesson']);
    }
  });
});
