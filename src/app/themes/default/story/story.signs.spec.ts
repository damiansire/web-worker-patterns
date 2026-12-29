import { INTRO_STEP_IDS } from './story.levels';
import {
  HOME_THINGS,
  INTRO_THINGS,
  isUnder,
  knotOf,
  LEVEL_THINGS,
  newIn,
  Rect,
  Sign,
  spreadOut,
  tells,
  ThingId,
  THINGS,
  toSign,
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
    // "Lo que ves" is the page in both, but in the levels it isn't only main who draws it.
    for (const things of [HOME_THINGS, ...Object.values({ ...INTRO_THINGS, ...LEVEL_THINGS })]) {
      expect(new Set(things.map((id) => THINGS[id].sign)).size).toBe(things.length);
    }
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

describe('toSign', () => {
  it('leaves out what is less of its own, if there is more in sight than what fits', () => {
    for (const things of Object.values(LEVEL_THINGS)) {
      const signs = toSign(things);
      expect(signs).toHaveLength(5);
      expect(signs).toEqual(things.filter((id) => signs.includes(id)));
    }
  });

  it('says it once: the door is not told with a worker in front of it', () => {
    expect(toSign(['main', 'worker', 'door'])).toEqual(['main', 'worker']);
    expect(toSign(['main', 'door'])).toEqual(['main', 'door']);
  });
});

describe('isUnder', () => {
  it('tells what is covered from what is beside it', () => {
    const bubble = { left: 10, top: 10, right: 50, bottom: 30 };
    expect(isUnder({ x: 30, y: 20 }, [bubble])).toBe(true);
    expect(isUnder({ x: 30, y: 40 }, [bubble])).toBe(false);
    expect(isUnder({ x: 30, y: 20 }, [])).toBe(false);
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
    expect(newIn('recap', new Set<ThingId>(['main']))?.name).toBe('la vuelta');
    expect(newIn('recap', new Set<ThingId>(['turn']))).toBeNull();
  });
});

describe('spreadOut', () => {
  const room: Rect = { left: 0, top: 0, right: 365, bottom: 460 };
  /** One tied to the very place where it would like to be. */
  const sign = (x: number, y: number, w = 140, h = 44): Sign => ({ x, y, w, h, knots: [{ x, y }] });
  const overlap = (a: Sign, b: Sign) =>
    Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
  const box = ({ left, top, right, bottom }: Rect): Sign =>
    sign((left + right) / 2, (top + bottom) / 2, right - left, bottom - top);
  const expectApart = (signs: readonly Sign[], clear: readonly Rect[] = [], within = room) => {
    signs.forEach((one, i) => {
      for (const other of signs.slice(i + 1)) expect(overlap(one, other)).toBe(false);
      for (const fixed of clear) expect(overlap(one, box(fixed))).toBe(false);
      expect(one.x - one.w / 2).toBeGreaterThanOrEqual(within.left);
      expect(one.x + one.w / 2).toBeLessThanOrEqual(within.right);
      expect(one.y - one.h / 2).toBeGreaterThanOrEqual(within.top);
      expect(one.y + one.h / 2).toBeLessThanOrEqual(within.bottom);
    });
  };

  it('leaves alone the ones that are fine', () => {
    const signs = [sign(90, 100), sign(270, 100, 120)];
    expect(spreadOut(signs, room)).toEqual(signs);
  });

  it('keeps inside a sign whose thing is at the edge', () => {
    const [edge] = spreadOut([sign(340, 2, 120)], room);
    expectApart([edge]);
    expect(edge.y).toBeLessThan(40);
  });

  it('takes apart the five of the fullest step on a phone', () => {
    // Main, the box, the tray, the page and the door at 390 x 844, all with letters of 14 px.
    const signs = spreadOut(
      [
        sign(95, 232, 146),
        sign(95, 90, 146),
        sign(185, 268, 138),
        sign(182, 440, 112),
        sign(307, 170, 120),
      ],
      room,
      [{ left: 8, top: 8, right: 86, bottom: 88 }],
    );
    expectApart(signs, [{ left: 8, top: 8, right: 86, bottom: 88 }]);
  });

  it('takes apart two that want the very same place, against a corner', () => {
    expectApart(spreadOut([sign(0, 0), sign(0, 0), sign(0, 0)], room));
  });

  it('stays off what has to be in sight', () => {
    const bubble = { left: 0, top: 150, right: 200, bottom: 260 };
    const signs = spreadOut([sign(150, 210)], room, [bubble]);
    expectApart(signs, [bubble]);
  });

  it('goes around when the gap between two things is too narrow for it', () => {
    const page = { left: 40, top: 40, right: 300, bottom: 200 };
    const tray = { left: 60, top: 240, right: 240, bottom: 290 };
    const signs = spreadOut([sign(230, 200, 120), sign(220, 240, 90)], room, [page, tray]);
    expectApart(signs, [page, tray]);
    // And no farther than it takes.
    for (const { y } of signs) expect(Math.abs(y - 220)).toBeLessThan(110);
  });

  it('goes off what is better seen, but not at any price', () => {
    const beside = { left: 100, top: 100, right: 170, bottom: 160 };
    const [near] = spreadOut([sign(90, 130, 100, 40)], room, [], [beside]);
    expectApart([near], [beside]);
    // Under a page that fills the room there is no place near: it stays over its edge.
    const page = { left: 0, top: 0, right: 365, bottom: 456 };
    const [over] = spreadOut([sign(180, 220, 100, 40)], room, [], [page]);
    expect(over).toMatchObject({ x: 180, y: 220 });
  });

  it('goes off something small, too: covering all of it is as bad as being all over a big one', () => {
    const name = { left: 80, top: 124, right: 100, bottom: 136 };
    expectApart(spreadOut([sign(90, 130, 100, 40)], room, [], [name]), [name]);
  });

  it('ties it short: over its thing before far under it, held by the end that is nearer', () => {
    // A crowd at the feet of who it is about, down to the edge of the room.
    const feet = { left: 0, top: 200, right: 365, bottom: 400 };
    const [head, foot] = [
      { x: 180, y: 110 },
      { x: 180, y: 190 },
    ];
    const [over] = spreadOut([{ ...sign(180, 214), knots: [foot, head] }], room, [feet]);
    expectApart([over], [feet]);
    expect(over.y).toBeLessThan(200);
    expect(knotOf(over)).toBe(over.y < 150 ? head : foot);
    expect(knotOf({ ...over, y: 90 })).toBe(head);
    expect(knotOf({ ...over, y: 210 })).toBe(foot);
  });

  it('has two change places, instead of leaving their strings across each other', () => {
    // On a phone, the finished box at the feet of main: his sign, that goes first, was taking the
    // place of the other one, and there is another for him over his head.
    const [feet, head] = [
      { x: 102, y: 257 },
      { x: 102, y: 182 },
    ];
    const [name, face, page] = [
      { left: 83, top: 231, right: 128, bottom: 250 },
      { left: 83, top: 187, right: 137, bottom: 219 },
      { left: 0, top: 317, right: 344, bottom: 417 },
    ];
    const box = { ...sign(96, 282, 112, 34), knots: [{ x: 75, y: 282 }] };
    const signs = spreadOut(
      [{ ...sign(102, 274, 159, 34), knots: [feet, head] }, box],
      { left: 0, top: 0, right: 344, bottom: 520 },
      [],
      [name, face, page],
    );
    expect(signs[1]).toMatchObject({ x: box.x, y: box.y });
    expect(signs[0].y).toBeLessThan(face.top);
    expect(knotOf(signs[0])).toBe(head);
  });

  it('with no place left, covers as little as it can', () => {
    const wall = { left: 0, top: 0, right: 365, bottom: 440 };
    const [low] = spreadOut([sign(180, 200)], room, [wall]);
    expect(low.y).toBeCloseTo(460 - 22 - 6, 0);
  });

  it('finds a place for them from anywhere they start', () => {
    let seed = 7;
    const next = (max: number) => ((seed = (seed * 16807) % 2147483647) / 2147483647) * max;
    for (let n = 0; n < 20; n++) {
      const signs = Array.from({ length: 5 }, () => sign(next(365), next(460), 100 + next(46)));
      expectApart(spreadOut(signs, room));
    }
  });
});
