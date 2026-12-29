import {
  At,
  DeskLayout,
  GO_PX,
  GO_UNITS,
  HUGE_SIZE,
  layoutFor,
  Rect,
  roomFor,
  rowAt,
  shapeFor,
} from './minute.layout';

/** The stage in a monitor, two laptops, a tablet, phones and phones on their side. */
const STAGES: readonly (readonly [number, number])[] = [
  [2952, 1263],
  [1367, 797],
  [1630, 760],
  [1060, 610],
  [1350, 640],
  [760, 940],
  [374, 742],
  [357, 543],
  [344, 540],
  [357, 430],
  [344, 516],
  [820, 306],
  [650, 290],
  [620, 280],
];

const around = ({ x, y }: At, w: number, h = w): Rect => ({ x: x - w / 2, y: y - h / 2, w, h });
const apart = (a: Rect, b: Rect) =>
  a.x + a.w <= b.x + 0.5 ||
  b.x + b.w <= a.x + 0.5 ||
  a.y + a.h <= b.y + 0.5 ||
  b.y + b.h <= a.y + 0.5;
const huge = ({ card, size }: DeskLayout) =>
  around(card, size * HUGE_SIZE, size * HUGE_SIZE * 0.78);

describe.each(STAGES)('un minuto: dónde va cada cosa en %i x %i', (w, h) => {
  const at = layoutFor(w, h);
  const row = Array.from({ length: 5 }, (_, n) => around(rowAt(at, n), at.rowSize));
  const note = around(at.note, at.note.w, at.note.h);

  it('las fotos se distinguen, y su botón entra en ellas', () => {
    // As `minute-page.component.scss` measures them.
    const { w: pageW, h: pageH } = at.page;
    if (at.shape !== 'low') expect(Math.min(pageW * 0.28, pageH * 1.5 - 120)).toBeGreaterThan(78);
  });

  it('todo entra', () => {
    for (const box of [at.page, huge(at), note, ...row]) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.w).toBeLessThanOrEqual(w);
      expect(box.y + box.h).toBeLessThanOrEqual(h);
    }
  });

  it('la enorme no tapa la página, ni la fila, ni la nota', () => {
    for (const box of [at.page, note, ...row]) expect(apart(huge(at), box)).toBe(true);
  });

  it('la nota no tapa la fila ni la página', () => {
    for (const box of [at.page, ...row]) expect(apart(note, box)).toBe(true);
  });

  it('cuando llega main, él, la página y lo que dice no se tapan', () => {
    const { page, spot, talk, box, yarn } = roomFor(w, h);
    const main = around({ x: spot.x, y: spot.y - 90 * spot.k }, 230 * spot.k, 180 * spot.k);
    for (const [a, b] of [
      [page, talk],
      [page, box],
      [page, main],
      [talk, box],
      [talk, main],
      // What the violet hand brings, at the end.
      [around(yarn, 60 * at.k), page],
      [around(yarn, 60 * at.k), talk],
      [around(yarn, 60 * at.k), main],
    ]) {
      expect(apart(a, b)).toBe(true);
    }
    for (const at of [page, talk, box]) {
      expect(at.x).toBeGreaterThanOrEqual(0);
      expect(at.y).toBeGreaterThanOrEqual(0);
      expect(at.x + at.w).toBeLessThanOrEqual(w);
      expect(at.y + at.h).toBeLessThanOrEqual(h);
    }
  });

  it('las tarjetas se tocan con el dedo', () => {
    expect(at.rowSize).toBeGreaterThanOrEqual(44);
    expect(at.size).toBeGreaterThanOrEqual(80);
  });
});

describe('un minuto: los botones del final', () => {
  it('en un teléfono acostado, entran enteros al otro lado de main', () => {
    for (const [w, h] of [
      [820, 306],
      [820, 265],
      [643, 251],
      [650, 290],
      [544, 196],
    ]) {
      expect(shapeFor(w, h)).toBe('low');
      const { spot, talk } = roomFor(w, h);
      expect(spot.x + GO_UNITS * spot.k + GO_PX).toBeLessThanOrEqual(w);
      // And what he says still has room on this one.
      expect(talk.w).toBeGreaterThan(w * 0.4);
    }
  });
});

describe('un minuto: la forma', () => {
  it('parado, la mesa va debajo; acostado y bajito, al lado', () => {
    expect(shapeFor(374, 742)).toBe('tall');
    expect(shapeFor(3364, 1238)).toBe('wide');
    expect(shapeFor(820, 306)).toBe('low');
  });

  it('en una pantalla muy ancha, la mesa no queda vacía a los costados', () => {
    const [w, h] = STAGES[0];
    const at = layoutFor(w, h);
    expect(rowAt(at, 4).x + at.rowSize / 2).toBeGreaterThan(w * 0.94);
    expect(at.note.x - at.note.w / 2).toBeLessThan(w * 0.22);
  });
});
