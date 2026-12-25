import { INTRO_STEP_IDS } from '../story.levels';
import { firstMissing, STEP_TITLES } from './intro.steps';

describe('los pasos de «Conocé a main»', () => {
  it('sigue por el primero que falta, y si no falta ninguno arranca de nuevo', () => {
    const done = new Set<string>();
    expect(firstMissing((id) => done.has(id))).toBe(0);
    done.add('hello').add('code').add('busy');
    expect(firstMissing((id) => done.has(id))).toBe(INTRO_STEP_IDS.indexOf('tray'));
    for (const id of INTRO_STEP_IDS) done.add(id);
    expect(firstMissing((id) => done.has(id))).toBe(0);
  });

  it('cada uno tiene un nombre corto', () => {
    for (const id of INTRO_STEP_IDS) expect(STEP_TITLES[id].length).toBeLessThan(20);
  });
});
