import { CONTENT, MAIN_AT } from '../scene/scene.art';
import { layoutFor, placeAt, roomsOf, sixViewFor } from './six.layout';

/** The room the stage has in each screen: monitor, laptop, tablet, phones. */
const STAGES = [
  ['wide', 2960, 1270],
  ['wide', 1366, 800],
  ['wide', 828, 270],
  ['wide', 542, 194],
  ['tall', 804, 760],
  ['tall', 374, 500],
  ['tall', 344, 330],
] as const;

describe('where everything goes in "Seis cajas"', () => {
  it('fits in every screen', () => {
    for (const [view, w, h] of STAGES) {
      const at = layoutFor(view, w, h);
      const px = (x: number) => at.x0 + x * at.k;
      const py = (y: number) => at.y0 + y * at.k;
      const { x, y, w: cw, h: ch } = at.content;
      expect(px(x)).toBeGreaterThanOrEqual(-0.01);
      expect(px(x + cw)).toBeLessThanOrEqual(w + 0.01);
      expect(py(y)).toBeGreaterThanOrEqual(-0.01);
      expect(py(y + ch)).toBeLessThanOrEqual(h + 0.01);
    }
  });

  it('knows when there is no room for the names, or for a bubble over their heads', () => {
    const told = STAGES.map(([view, w, h]) => {
      const { small, flat } = layoutFor(view, w, h);
      return [small, flat];
    });
    expect(told).toEqual([
      [false, false],
      [false, false],
      [true, true],
      [true, true],
      [false, false],
      [false, false],
      [true, false],
    ]);
  });

  it('the two rooms go side by side on a phone lying down, however small it is', () => {
    expect(sixViewFor(844, 390)).toBe('wide');
    expect(sixViewFor(568, 320)).toBe('wide');
    expect(sixViewFor(360, 640)).toBe('tall');
    expect(sixViewFor(580, 500)).toBe('tall');
  });

  it("what is let go on someone is theirs, and in the middle of nowhere, nobody's", () => {
    for (const view of ['wide', 'tall'] as const) {
      const at = layoutFor(view, 1000, 700);
      expect(placeAt(at, { x: MAIN_AT.x, y: 400 })).toBe('main');
      expect(placeAt(at, { x: at.worker, y: 400 })).toBe('worker');
      expect(placeAt(at, at.tube)).toBe('worker');
      expect(placeAt(at, { x: at.scissors.x, y: at.scissors.y - 50 })).toBe('scissors');
      expect(placeAt(at, { x: at.trash.x, y: at.trash.y - 50 })).toBe('trash');
      expect(placeAt(at, at.hang)).toBeNull();
    }
  });

  it('the two scenes are drawn at the same size', () => {
    for (const [view, w, h] of STAGES) {
      const at = layoutFor(view, w, h);
      const { otherAt, wallAt, main, other } = roomsOf(at, w, h);
      const sizeOf = (width: number, frame: typeof main) =>
        width / (CONTENT.w + (frame.wallLeft ?? 0) + (frame.wallRight ?? 0));
      expect(sizeOf(wallAt, main)).toBeCloseTo(at.k);
      expect(sizeOf(w - otherAt, other)).toBeCloseTo(at.k);
      expect(main.top).toBeCloseTo(other.top);
    }
  });
});
