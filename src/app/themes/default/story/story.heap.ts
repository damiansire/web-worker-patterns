import { seeded } from './scene/scene.physics';

/** One of the little things main hands over: a nut, a ball, a box or a screw. */
export interface LittleShape {
  shape: string;
  color: string;
  at: string;
}
const SHAPES = [
  'M-10 0L-5 -9H5L10 0L5 9H-5ZM3.6 0A3.6 3.6 0 1 0 -3.6 0A3.6 3.6 0 1 0 3.6 0Z',
  'M-8.5 0A8.5 8.5 0 1 0 8.5 0A8.5 8.5 0 1 0 -8.5 0Z',
  'M-8 -8H8V8H-8Z',
  'M-9 -11H9V-5H3V13L0 18L-3 13V-5H-9Z',
];
const COLORS = ['#7fc278', '#f3c24f', '#e5534b', '#c4b0ea', '#6f9fd0', '#fffdf8', '#e8a33a'];

/**
 * A heap of little things, always the same one: `half` its width and as tall as `height`. The
 * farther from the middle, the lower. Its bottom is at 0,0, and it is drawn from top to bottom.
 */
export function heapOf(
  things: number,
  half: number,
  height: number,
  size = 0.72,
): readonly LittleShape[] {
  return Array.from({ length: things }, (_, i) => {
    const x = (seeded(i + 1) * 2 - 1) * half;
    const top = height * (1 - (x / (half + 12)) ** 2);
    const y = -seeded(i + 101) * top;
    return {
      shape: SHAPES[i % SHAPES.length],
      color: COLORS[(i * 3 + Math.floor(i / 7)) % COLORS.length],
      at: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.round(seeded(i + 201) * 180)}) scale(${size})`,
      y,
    };
  }).sort((a, b) => a.y - b.y);
}
