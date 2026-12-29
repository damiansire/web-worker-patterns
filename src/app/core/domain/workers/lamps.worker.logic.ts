import { Ctx2D } from './offscreen-canvas.worker.logic';
import type { PhotoJob } from './photo.worker.logic';

/**
 * The row of lamps of "Tic, tac": one more is lit on every tick of the thread that owns the row.
 * Main draws his and the worker draws his own, with this same function, so the only thing that can
 * tell them apart is which thread got to paint. Pure logic: tested without a worker or a canvas.
 */

/** Colors already resolved: a worker has no CSS to read them from. */
export interface LampPalette {
  on: string;
  off: string;
  ink: string;
  glow: string;
}

/** In pixels of the canvas. */
export interface LampSize {
  width: number;
  height: number;
}

/** Something of the page to be changed. Main does it; a worker who is asked to can only try. */
export type PageChange = { type: 'retitle'; title: string } | { type: 'tint'; color: string };

/** What the page asks the worker for. */
export type LampsCommand =
  | {
      type: 'init';
      /** Missing when the browser can't hand a canvas over: then main draws the ticks he is told of. */
      canvas: OffscreenCanvas | null;
      size: LampSize;
      palette: LampPalette;
      total: number;
    }
  | { type: 'resize'; size: LampSize }
  /** Its clock starts, with every lamp off. */
  | { type: 'start'; everyMs: number }
  /** Its clock stops where it is, or goes on from there. */
  | { type: 'hold'; on: boolean }
  /** No clock, and every lamp off. */
  | { type: 'reset' }
  /** A heavy job, in one go: until it is done, his own clock waits. */
  | { type: 'work'; job: PhotoJob }
  | PageChange;

/** What the worker tells the page. `at` is on the clock of the date, the only one they share. */
export type LampsReport =
  | { type: 'ready' }
  | { type: 'tick'; n: number; at: number }
  | { type: 'worked' }
  | { type: 'no-page'; reason: string };

type LampCtx = Pick<
  Ctx2D,
  'clearRect' | 'beginPath' | 'arc' | 'fill' | 'stroke' | 'fillStyle' | 'strokeStyle' | 'lineWidth'
>;

const TAU = Math.PI * 2;

/** Where each lamp goes: evenly spaced, in a row, and as big as they fit without touching. */
export function lampSpots(total: number, { width, height }: LampSize) {
  const step = width / total;
  const r = Math.min(step * 0.34, height * 0.34);
  return Array.from({ length: total }, (_, i) => ({ x: step * (i + 0.5), y: height / 2, r }));
}

export function drawLamps(
  ctx: LampCtx,
  lit: number,
  total: number,
  size: LampSize,
  palette: LampPalette,
): void {
  ctx.clearRect(0, 0, size.width, size.height);
  lampSpots(total, size).forEach(({ x, y, r }, i) => {
    const on = i < lit;
    if (on) {
      ctx.beginPath();
      ctx.arc(x, y, r * 1.36, 0, TAU);
      ctx.fillStyle = palette.glow;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = on ? palette.on : palette.off;
    ctx.fill();
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = Math.max(1, r * 0.16);
    ctx.stroke();
  });
}
