import { describe, expect, it } from 'vitest';
import { SPOTS } from '../intro/intro.props';
import { homeSpot } from '../story.home';
import { DOORSTEP, MAIN_AT } from './scene.art';
import { boxSize } from './scene.box';
import { BUILD, carrying } from './scene.poses';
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

describe('where a box that slips from the worker ends', () => {
  it('is seen whole, lying on its side, and it is not at main’s feet', () => {
    const { w, h } = boxSize({ words: ['título'], small: true });
    const lying = (deg: number) => [
      Math.sin((deg * Math.PI) / 180) * h,
      (Math.cos((deg * Math.PI) / 180) * w) / 2,
    ];
    for (const name of ['wide', 'tall', 'pair'] as const) {
      const { content, slips, worker } = SETS[name];
      const [long, half] = lying(70);
      const foot = worker + slips;
      const far = foot + Math.sign(slips) * (long + half);
      expect(Math.max(foot, far), name).toBeLessThan(content.x + content.w);
      expect(Math.min(foot, far), name).toBeGreaterThan(MAIN_AT.x + 100);
    }
  });
});

describe('the turn main takes', () => {
  it('is seen whole, with its name', () => {
    for (const [set, view] of [
      ['turn', 'wide'],
      ['tall', 'tall'],
    ] as const) {
      const { content } = SETS[set];
      const { ring, name } = SPOTS[view];
      const thread = ring.y + ring.ry + 5;
      const plate = name.y + 23 + 2;
      expect(Math.max(thread, plate), set).toBeLessThanOrEqual(content.y + content.h);
    }
  });
});

describe('where there are three of them', () => {
  /** How far to our right the elbow of the worker gets with a box on his head, line and all. */
  const elbow = () => {
    const [x1, , x2, , x] = carrying('worker', boxSize({ words: [] }).w).arms[1];
    const along = Array.from({ length: 21 }, (_, i) => i / 20);
    const bend = along.map(
      (t) => 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t ** 2 * x2 + t ** 3 * x,
    );
    return BUILD.worker.shoulders[1] + Math.max(...bend) + 9;
  };

  it('on a phone the worker makes room for the compositor, and he is still seen whole', () => {
    const { content, worker } = SETS.trio;
    expect(worker).toBeGreaterThan(SETS.tall.worker + 30);
    expect(worker + elbow()).toBeLessThan(content.x + content.w);
  });

  it('the one at the door is seen whole too, next to the first one', () => {
    for (const name of ['wide', 'pair'] as const) {
      const { content, worker, other } = SETS[name];
      expect(other + elbow() * DOORSTEP.scale, name).toBeLessThan(content.x + content.w);
      expect(other - worker, name).toBeGreaterThanOrEqual(100);
    }
    // And the elbow of the first one doesn't get to the hand main has at his ear.
    expect(SETS.pair.worker - elbow()).toBeGreaterThan(MAIN_AT.x + 146);
  });
});

describe('where a finished box is left', () => {
  /** What it takes on the floor, leaning a little, in units of the drawing. */
  const left = (name: SetName) => {
    const { x, y, scale } = SETS[name].done;
    const { w, h } = boxSize({ words: [] });
    const half = (w * scale) / 2 + Math.sin((7 * Math.PI) / 180) * h * scale;
    return { from: MAIN_AT.x + x - half, to: MAIN_AT.x + x + half, foot: MAIN_AT.y + y };
  };
  /** Half of the tray, with its frame. */
  const TRAY = 118;

  it('is seen whole, and the tray has its own place', () => {
    for (const name of ['wide', 'tall', 'trio', 'pair'] as const) {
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
