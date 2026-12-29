import gsap from 'gsap';
import { MAIN_AT } from './scene.art';
import { createIdle } from './scene.idle';
import { FIST, REST, WAITING } from './scene.poses';
import { svgEl } from './scene.svg';

/** Main without a drawing: what he does is only written down. */
function rehearse({ loaded = false, hangs = false, throws = true, calm = false } = {}) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const piece = () => svgEl(svg, 'path');
  const log: string[] = [];
  const mouthO = svgEl(svg, 'ellipse', { rx: 9, ry: 0.1 });
  const fist = svgEl(svg, 'circle', { r: 13 });
  const fx = svgEl(svg, 'g');
  const idle = createIdle({
    face: { brows: [piece()], lids: [piece()], mouth: piece(), mouthO },
    fx,
    calm,
    throws,
    fist: { hand: fist, at: () => ({ x: 0, y: 0 }) },
    waiting: () => WAITING.ear,
    missing: () => ({ x: 1, y: 2 }),
    hangs: () => hangs,
    loaded: () => loaded,
    squash: () => log.push('squash'),
    bump: () => log.push('bump'),
    heave: (up) => log.push(up ? 'up' : 'down'),
    knocked: () => log.push('knock'),
  });
  const mouth = () => Number(mouthO.getAttribute('rx'));
  return { idle, log, fx, mouth, hand: () => Number(fist.getAttribute('r')) };
}

describe('lo que hace main mientras te espera', () => {
  let now = 0;
  /** So many seconds of waiting, a frame after the other. */
  const wait = (idle: { step(dt: number): void }, seconds: number, seen?: () => void) => {
    for (let i = 0; i < seconds * 20; i++) {
      idle.step(0.05);
      gsap.updateRoot((now += 0.05));
      seen?.();
    }
  };
  // The time of the drawing is moved by hand.
  beforeAll(() => {
    gsap.ticker.remove(gsap.updateRoot);
    now = gsap.globalTimeline.time();
  });
  afterAll(() => gsap.ticker.add(gsap.updateRoot));

  it('al principio nada; después mira lo que falta, silba y revolea la corona, de a una cosa', () => {
    const { idle, mouth, fx } = rehearse();
    wait(idle, 3);
    expect(idle.now).toEqual({ pose: null, looks: null, sway: 0, crown: { up: 0, turn: 0 } });

    const seen: string[] = [];
    let highest = 0;
    wait(idle, 22, () => {
      const { looks, pose, crown } = idle.now;
      const act = mouth() === 5 ? 'whistles' : crown.up ? 'crown' : looks?.x === 1 ? 'looks' : null;
      if (act && act !== seen.at(-1)) seen.push(act);
      expect(pose).toBe(act === 'whistles' || act === 'crown' ? REST.main : pose);
      if (act === 'looks') expect(pose).toBeNull(); // his hand stays at his ear
      highest = Math.max(highest, crown.up);
    });
    expect(seen).toEqual(['looks', 'whistles', 'crown', 'looks']);
    // Out of his head, and back on it.
    expect(highest).toBeGreaterThan(50);
    expect(idle.now.crown).toMatchObject({ up: 0, turn: 0 });
    expect(fx.childElementCount).toBe(0);
    idle.stop();
  });

  it('con una caja colgada, la corona le pega y no la atraviesa', () => {
    const { idle, log } = rehearse({ hangs: true });
    let highest = 0;
    wait(idle, 20, () => (highest = Math.max(highest, idle.now.crown.up)));
    expect(log).toContain('bump');
    // From its tip to the foot of the box (`BLOCK_HANGING`, in `scene.ts`).
    expect(highest).toBeLessThan(MAIN_AT.y - 204 - 44 - (MAIN_AT.y - 286));
    idle.stop();
  });

  it('con lo que dice justo encima, la corona no se toca', () => {
    const { idle } = rehearse({ throws: false });
    wait(idle, 25, () => expect(idle.now.crown.up).toBe(0));
    idle.stop();
  });

  it('con la caja en brazos sólo la aguanta', () => {
    const { idle, log, mouth } = rehearse({ loaded: true });
    wait(idle, 12, () => expect(idle.now.pose || mouth() === 5).toBeFalsy());
    expect(log.slice(0, 2)).toEqual(['up', 'down']);
    expect(log).not.toContain('squash');
    idle.stop();
  });

  it('apenas hay otra cosa que hacer, deja todo como estaba', () => {
    const { idle, mouth } = rehearse();
    for (const seconds of [9.5, 16, 16.3]) {
      wait(idle, seconds);
      idle.stop();
      expect(idle.now).toMatchObject({ pose: null, looks: null });
      expect(mouth()).toBe(9);
      wait({ step: () => undefined }, 0.3);
      expect(idle.now.sway).toBe(0);
      expect(idle.now.crown).toMatchObject({ up: 0, turn: 0 });
      // And the next time it starts from the beginning.
      wait(idle, 3);
      expect(idle.now).toMatchObject({ pose: null, looks: null });
      idle.stop();
    }
  });

  it('para llamarte golpea dos veces el vidrio con una mano, y la otra sigue en la oreja', () => {
    const { idle, log, hand, fx } = rehearse();
    wait(idle, 9.5); // halfway through a tune
    idle.call('knock');
    expect(idle.now.pose?.arms).toEqual([FIST, WAITING.ear.arms[1]]);
    let biggest = 0;
    wait(idle, 2, () => (biggest = Math.max(biggest, hand())));
    expect(log.filter((what) => what === 'knock')).toHaveLength(2);
    expect(biggest).toBeGreaterThan(22);
    expect(hand()).toBe(13);
    expect(idle.now.pose).toBeNull();
    wait(idle, 1);
    expect(fx.childElementCount).toBe(0);
    idle.stop();
  });

  it('sin movimiento, la mano está en el vidrio lo que tardás en leerlo, y nada más se mueve', () => {
    const { idle, log, hand, fx } = rehearse({ calm: true });
    idle.call('knock');
    expect(idle.now.pose?.arms[0]).toBe(FIST);
    wait(idle, 1, () => expect(hand()).toBe(13));
    expect(log).toEqual(['knock']);
    expect(fx.childElementCount).toBe(1);
    for (let i = 0; i < 60; i++) gsap.updateRoot((now += 0.05));
    expect(idle.now.pose).toBeNull();
    expect(fx.childElementCount).toBe(0);
    for (const how of ['jump', 'play'] as const) {
      idle.call(how);
      expect(idle.now).toMatchObject({ pose: null, looks: null });
    }
    idle.stop();
  });

  it('con la caja en brazos, te llame como te llame, sólo puede aguantarla', () => {
    const { idle, log } = rehearse({ loaded: true });
    for (const how of ['jump', 'play'] as const) {
      idle.call(how);
      wait(idle, 1);
    }
    expect(log).toEqual(['up', 'down', 'up', 'down']);
    idle.stop();
  });
});
