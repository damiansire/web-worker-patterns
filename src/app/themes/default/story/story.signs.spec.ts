import { INTRO_STEP_IDS } from './story.levels';
import {
  HOME_THINGS,
  INTRO_THINGS,
  newIn,
  Rect,
  Sign,
  spreadOut,
  tells,
  ThingId,
  THINGS,
} from './story.signs';

const words = (text: string) => text.split(/\s+/).length;

describe('what each thing says', () => {
  const all = Object.values(THINGS);

  it('has two or three words on its sign, and one idea in the bubble', () => {
    for (const { sign, tells: text } of all) {
      expect(words(sign), sign).toBeGreaterThanOrEqual(2);
      expect(words(sign), sign).toBeLessThanOrEqual(3);
      expect(words(text), text).toBeLessThanOrEqual(12);
    }
    expect(new Set(all.map(({ sign }) => sign)).size).toBe(all.length);
  });

  it('starts by asking for a sign, and then tells that one', () => {
    expect(tells(null)).toContain('cartel');
    expect(tells('tray')).toBe(THINGS.tray.tells);
  });

  it('never puts more than five on a screen', () => {
    for (const things of [HOME_THINGS, ...Object.values(INTRO_THINGS)]) {
      expect(things.length).toBeLessThanOrEqual(5);
      expect(new Set(things).size).toBe(things.length);
    }
  });
});

describe('newIn', () => {
  it('announces only what the step before did not have', () => {
    INTRO_STEP_IDS.forEach((step, i) => {
      const fresh = newIn(step, new Set());
      if (!fresh) return;
      expect(INTRO_THINGS[step]).toContain(fresh.id);
      expect(INTRO_THINGS[INTRO_STEP_IDS[i - 1]]).not.toContain(fresh.id);
    });
  });

  it('has nothing to announce at first, nor what was already seen', () => {
    expect(newIn('hello', new Set())).toBeNull();
    expect(newIn('tray', new Set<ThingId>(['main']))?.name).toBe('la bandeja');
    expect(newIn('tray', new Set<ThingId>(['tray']))).toBeNull();
  });
});

describe('spreadOut', () => {
  const room: Rect = { left: 0, top: 0, right: 365, bottom: 460 };
  const overlap = (a: Sign, b: Sign) =>
    Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
  const box = ({ left, top, right, bottom }: Rect): Sign => ({
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    w: right - left,
    h: bottom - top,
  });
  const expectApart = (signs: readonly Sign[], clear: readonly Rect[] = [], within = room) => {
    signs.forEach((sign, i) => {
      for (const other of signs.slice(i + 1)) expect(overlap(sign, other)).toBe(false);
      for (const fixed of clear) expect(overlap(sign, box(fixed))).toBe(false);
      expect(sign.x - sign.w / 2).toBeGreaterThanOrEqual(within.left);
      expect(sign.x + sign.w / 2).toBeLessThanOrEqual(within.right);
      expect(sign.y - sign.h / 2).toBeGreaterThanOrEqual(within.top);
      expect(sign.y + sign.h / 2).toBeLessThanOrEqual(within.bottom);
    });
  };

  it('leaves alone the ones that are fine', () => {
    const signs = [
      { x: 90, y: 100, w: 140, h: 44 },
      { x: 270, y: 100, w: 120, h: 44 },
    ];
    expect(spreadOut(signs, room)).toEqual(signs);
  });

  it('keeps inside a sign whose thing is at the edge', () => {
    const [sign] = spreadOut([{ x: 340, y: 2, w: 120, h: 44 }], room);
    expectApart([sign]);
    expect(sign.y).toBeLessThan(40);
  });

  it('takes apart the five of the fullest step on a phone', () => {
    // Main, the box, the tray, the page and the door at 390 x 844, all with letters of 14 px.
    const signs = spreadOut(
      [
        { x: 95, y: 232, w: 146, h: 44 },
        { x: 95, y: 90, w: 146, h: 44 },
        { x: 185, y: 268, w: 138, h: 44 },
        { x: 182, y: 440, w: 112, h: 44 },
        { x: 307, y: 170, w: 120, h: 44 },
      ],
      room,
      [{ left: 8, top: 8, right: 86, bottom: 88 }],
    );
    expectApart(signs, [{ left: 8, top: 8, right: 86, bottom: 88 }]);
  });

  it('takes apart two that want the very same place, against a corner', () => {
    const same = { x: 0, y: 0, w: 140, h: 44 };
    expectApart(spreadOut([same, same, same], room));
  });

  it('stays off what has to be in sight', () => {
    const bubble = { left: 0, top: 150, right: 200, bottom: 260 };
    const signs = spreadOut([{ x: 150, y: 210, w: 140, h: 44 }], room, [bubble]);
    expectApart(signs, [bubble]);
  });

  it('goes around when the gap between two things is too narrow for it', () => {
    const page = { left: 40, top: 40, right: 300, bottom: 200 };
    const tray = { left: 60, top: 240, right: 240, bottom: 290 };
    const signs = spreadOut(
      [
        { x: 230, y: 200, w: 120, h: 44 },
        { x: 220, y: 240, w: 90, h: 44 },
      ],
      room,
      [page, tray],
    );
    expectApart(signs, [page, tray]);
    // And no farther than it takes.
    for (const { y } of signs) expect(Math.abs(y - 220)).toBeLessThan(110);
  });

  it('goes off what is better seen, but not at any price', () => {
    const beside = { left: 100, top: 100, right: 170, bottom: 160 };
    const [near] = spreadOut([{ x: 90, y: 130, w: 100, h: 40 }], room, [], [beside]);
    expectApart([near], [beside]);
    // Under a page that fills the room there is no place near: it stays over its edge.
    const page = { left: 0, top: 0, right: 365, bottom: 456 };
    const [over] = spreadOut([{ x: 180, y: 220, w: 100, h: 40 }], room, [], [page]);
    expect(over).toMatchObject({ x: 180, y: 220 });
  });

  it('with no place left, covers as little as it can', () => {
    const wall = { left: 0, top: 0, right: 365, bottom: 440 };
    const [sign] = spreadOut([{ x: 180, y: 200, w: 140, h: 44 }], room, [wall]);
    expect(sign.y).toBeCloseTo(460 - 22 - 6, 0);
  });

  it('finds a place for them from anywhere they start', () => {
    let seed = 7;
    const next = (max: number) => ((seed = (seed * 16807) % 2147483647) / 2147483647) * max;
    for (let n = 0; n < 60; n++) {
      const signs = Array.from({ length: 5 }, () => ({
        x: next(365),
        y: next(460),
        w: 100 + next(46),
        h: 44,
      }));
      expectApart(spreadOut(signs, room));
    }
  });
});
