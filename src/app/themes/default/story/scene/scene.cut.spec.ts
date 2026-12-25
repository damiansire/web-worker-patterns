import { cutLines, Grid, piecesShape } from './scene.cut';

const BOX: Grid = { w: 100, h: 60, n: 5 };

/** How much of the box a shape covers, counting only what is inside of it. */
function covered(shape: string, { w, h }: Grid): number {
  const inside = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
  return [...shape.matchAll(/M(\S+) (\S+)H(\S+)V(\S+)H\S+Z/g)].reduce(
    (area, [, x0, y0, x1, y1]) => {
      const width = inside(+x1, -w / 2, w / 2) - inside(+x0, -w / 2, w / 2);
      return area + width * (inside(+y1, -h, 0) - inside(+y0, -h, 0));
    },
    0,
  );
}

describe('la caja cortada', () => {
  it('la que queda y la que ya está hacen siempre una caja entera', () => {
    const all = BOX.n ** 2;
    for (let done = 0; done <= all; done++) {
      const left = covered(piecesShape(BOX, done, all), BOX);
      const pile = covered(piecesShape(BOX, all - done, all), BOX);
      expect(left).toBeCloseTo((BOX.w * BOX.h * (all - done)) / all, 0);
      expect(left + pile).toBeCloseTo(BOX.w * BOX.h, 0);
    }
  });

  it('se va de arriba para abajo: la última fila es la que apoya', () => {
    const [first] = piecesShape(BOX, 20, 25).split('Z');
    expect(first).toMatch(/^M-56 -12H56V6/); // the whole last row, with its border
    expect(piecesShape(BOX, 25, 25)).toBe('');
  });

  it('las líneas del corte llegan hasta donde pasó la tijera', () => {
    expect(cutLines(BOX, 0)).toBe('');
    const half = cutLines(BOX, 0.5);
    expect(half.match(/V0/g)).toHaveLength(2); // the ones on the right
    expect(half).toContain('H0');
    expect(cutLines(BOX).match(/V0/g)).toHaveLength(4);
    expect(cutLines(BOX).match(/H-50/g)).toHaveLength(4);
  });
});
