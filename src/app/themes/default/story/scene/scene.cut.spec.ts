import { cutLines, cutWidth, Strips, stripsShape } from './scene.cut';

const BOX: Strips = { w: 100, h: 60, n: 5 };

/** How much of the box a shape covers, counting only what is inside of it. */
function covered(shape: string, { w, h }: Strips): number {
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
    for (let done = 0; done <= BOX.n; done++) {
      const left = covered(stripsShape(BOX, done, BOX.n), BOX);
      const pile = covered(stripsShape(BOX, 0, done), BOX);
      expect(left).toBeCloseTo((BOX.w * BOX.h * (BOX.n - done)) / BOX.n, 0);
      expect(left + pile).toBeCloseTo(BOX.w * BOX.h, 0);
    }
  });

  it('se va de arriba para abajo: la última franja es la que apoya, con su borde', () => {
    expect(stripsShape(BOX, 4, 5)).toBe('M-56 -12H56V6H-56Z');
    expect(stripsShape(BOX, 5, 5)).toBe('');
  });

  it('las líneas del corte llegan hasta donde pasó la tijera', () => {
    expect(cutLines(BOX, 0)).toBe('');
    expect(cutLines(BOX, 0.5).match(/H0/g)).toHaveLength(4);
    expect(cutLines(BOX).match(/H-50/g)).toHaveLength(4);
  });

  it('por más franjas que sean, entre línea y línea se sigue viendo la caja', () => {
    for (const n of [4, 25, 100]) {
      expect(cutWidth({ ...BOX, n }, 5)).toBeLessThan(BOX.h / n / 2);
    }
  });
});
