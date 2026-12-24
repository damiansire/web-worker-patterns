import { drawLamps, LampPalette, lampSpots } from './lamps.worker.logic';

const palette: LampPalette = { on: 'on', off: 'off', ink: 'ink', glow: 'glow' };
const size = { width: 800, height: 100 };

/** A canvas that only writes down what was painted, in order. */
function sheet() {
  const fills: string[] = [];
  const spots: { x: number; y: number; r: number }[] = [];
  let cleared = 0;
  const ctx = {
    clearRect: () => (cleared += 1),
    beginPath: () => {},
    arc: (x: number, y: number, r: number) => spots.push({ x, y, r }),
    fill() {
      fills.push(String(this.fillStyle));
    },
    stroke: () => {},
    fillStyle: '' as string | CanvasGradient | CanvasPattern,
    strokeStyle: '' as string | CanvasGradient | CanvasPattern,
    lineWidth: 0,
  };
  return { ctx, fills, spots, cleared: () => cleared };
}

describe('lamps worker logic', () => {
  it('las luces van en fila, sin tocarse y sin salirse', () => {
    const spots = lampSpots(8, size);
    expect(spots).toHaveLength(8);
    for (const [i, { x, y, r }] of spots.entries()) {
      expect(x - r).toBeGreaterThan(0);
      expect(x + r).toBeLessThan(size.width);
      expect(y + r).toBeLessThan(size.height);
      if (i) expect(x - spots[i - 1].x).toBeGreaterThan(r * 2);
    }
  });

  it('prende las primeras y deja apagado el resto', () => {
    const { ctx, fills, cleared } = sheet();
    drawLamps(ctx, 3, 8, size, palette);
    expect(cleared()).toBe(1);
    expect(fills.filter((f) => f === 'on')).toHaveLength(3);
    expect(fills.filter((f) => f === 'glow')).toHaveLength(3);
    expect(fills.filter((f) => f === 'off')).toHaveLength(5);
    // The lit ones come first: the row fills from the left, like a count.
    expect(fills.lastIndexOf('on')).toBeLessThan(fills.indexOf('off'));
  });

  it('apagadas o prendidas, están siempre todas', () => {
    for (const lit of [0, 8]) {
      const { ctx, fills } = sheet();
      drawLamps(ctx, lit, 8, size, palette);
      expect(fills.filter((f) => f !== 'glow')).toHaveLength(8);
    }
  });
});
