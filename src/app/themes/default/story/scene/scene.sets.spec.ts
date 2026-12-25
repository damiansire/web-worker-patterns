import { describe, expect, it } from 'vitest';
import { homeSpot } from '../story.home';
import { MAIN_AT } from './scene.art';
import { boxSize, PRIMES_BOX } from './scene.box';
import { labelScale, SetName, SETS } from './scene.sets';

describe('labelScale', () => {
  it('leaves the labels as they are when the drawing is big enough to read them', () => {
    expect(labelScale(1)).toBe(1);
    expect(labelScale(2.1)).toBe(1);
  });

  it('makes them grow on a phone, so that the letters never go under twelve px', () => {
    for (const k of [0.64, 0.55, 0.49, 0.475]) expect(20 * k * labelScale(k)).toBeGreaterThan(12);
  });

  it('stops where they would not fit on who they name', () => {
    expect(labelScale(0.2)).toBe(1.3);
  });
});

describe('where a finished box is left', () => {
  /** What it takes on the floor, leaning a little, in units of the drawing. */
  const left = (name: SetName) => {
    const { x, y, scale } = SETS[name].done;
    const { w, h } = boxSize(PRIMES_BOX);
    const half = (w * scale) / 2 + Math.sin((7 * Math.PI) / 180) * h * scale;
    return { from: MAIN_AT.x + x - half, to: MAIN_AT.x + x + half, foot: MAIN_AT.y + y };
  };
  /** Half of the tray, with its frame. */
  const TRAY = 118;

  it('is seen whole, and the tray has its own place', () => {
    for (const name of ['wide', 'tall'] as const) {
      const { content, tray } = SETS[name];
      const box = left(name);
      expect(box.from).toBeGreaterThan(content.x);
      expect(box.foot).toBeLessThan(content.y + content.h);
      const apart = box.to < tray.x - TRAY * tray.scale || box.from > tray.x + TRAY * tray.scale;
      expect(apart, name).toBe(true);
    }
  });

  it('is never under the button, which goes on his left', () => {
    expect(left('wide').from).toBeGreaterThan(MAIN_AT.x);
  });

  it('fits in the home of a phone', () => {
    for (const [w, h] of [
      [370, 765],
      [340, 560],
      [370, 585],
    ]) {
      const { k, x } = homeSpot(w, h, 250, 130);
      expect(left('home').from).toBeGreaterThan(MAIN_AT.x - x / k);
    }
  });
});
