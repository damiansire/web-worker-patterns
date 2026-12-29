import { handFor as inTheIntro } from './intro/intro.hand';
import { SPOTS } from './intro/intro.props';
import { MAIN_AT } from './scene/scene.art';
import { boxSize } from './scene/scene.box';
import { SetName, SETS } from './scene/scene.sets';
import { HandAt, handFor, ON_BOX, ON_MAIN } from './story.hand';

/** Where the foot of the box is while it hangs, in the levels and in the intro (`scene.ts`). */
const HANGS_AT = MAIN_AT.y - 286;
/** Half of the door, and where it starts and ends (`scene.art.ts`). */
const DOOR = { half: 61, top: 194, bottom: 430 };
const SETS_WITH_A_DOOR: readonly SetName[] = ['wide', 'tall', 'trio', 'pair'];

describe('la mano que muestra qué hacer', () => {
  it('toca la caja que cuelga', () => {
    const { w, h } = boxSize({ words: [] });
    expect(handFor('drop', 'wide')).toBe(ON_BOX);
    expect(Math.abs(ON_BOX.x - MAIN_AT.x)).toBeLessThan(w / 2 - 10);
    expect(ON_BOX.y).toBeLessThan(HANGS_AT - 10);
    expect(ON_BOX.y).toBeGreaterThan(HANGS_AT - h + 10);
  });

  it('golpea en la puerta, esté donde esté, y se la ve entera', () => {
    for (const set of SETS_WITH_A_DOOR) {
      const { door, content } = SETS[set];
      const { gesture, x, y } = handFor('knock', set)!;
      expect(gesture).toBe('knock');
      expect(Math.abs(x - door), set).toBeLessThan(DOOR.half - 10);
      expect(y).toBeGreaterThan(DOOR.top + 10);
      expect(y).toBeLessThan(DOOR.bottom - 100);
      // As wide as it is on a small phone, where it doesn't get any smaller.
      expect(x + 98, set).toBeLessThanOrEqual(content.x + content.w);
    }
  });

  it('no contesta las preguntas: cuando hay que elegir, no está', () => {
    for (const choice of ['main', 'worker', 'other', 'again', '25', 'css', 'skip']) {
      expect(handFor(choice, 'wide'), choice).toBeNull();
    }
  });

  it('a main lo toca en el cachete, y no en los ojos', () => {
    expect(inTheIntro('greet', 'wide')).toBe(ON_MAIN);
    const [x, y] = [ON_MAIN.x - MAIN_AT.x, ON_MAIN.y - MAIN_AT.y];
    expect(x).toBeGreaterThan(80);
    expect(x).toBeLessThan(110);
    expect(y).toBeGreaterThan(-120); // his eyes are higher
    expect(y).toBeLessThan(-60); // and his hand, with the thread, lower
  });

  it('agarra la hoja del título, y se la lleva hasta donde main la lee', () => {
    for (const view of ['wide', 'tall'] as const) {
      const { gesture, x, y, far } = inTheIntro('code', view) as Required<HandAt>;
      const { home, read } = SPOTS[view].sheet;
      expect(gesture).toBe('drag');
      expect(Math.abs(x - home.x)).toBeLessThan(140);
      expect(y - home.y).toBeGreaterThan(-92);
      expect(y - home.y).toBeLessThan(-62);
      expect({ x: home.x + far.x, y: home.y + far.y }).toEqual(read);
    }
  });

  it('lo que se hace en la página lo muestra la página', () => {
    expect(inTheIntro('five', 'wide')).toBeNull();
  });
});
