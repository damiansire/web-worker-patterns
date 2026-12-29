import { INTRO_ID, LEVELS } from './story.levels';
import { FINALE_ID } from './story.next-step';
import { screenOf } from './story.screens';

describe('which screen opens with each id', () => {
  it('the entry level and the end have their own; a level with a scene is played, the rest is read', () => {
    expect(screenOf(INTRO_ID)).toBe('intro');
    expect(screenOf(FINALE_ID)).toBe('finale');
    expect(screenOf('nobody-knows-this-one')).toBe('lesson');
    for (const { id, scene } of LEVELS) {
      if (id === INTRO_ID) continue;
      expect([id, screenOf(id)]).toEqual([id, scene ? 'stage' : 'lesson']);
    }
  });
});
