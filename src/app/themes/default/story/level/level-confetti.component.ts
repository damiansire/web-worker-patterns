import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { seeded } from '../scene/scene.physics';

const COLORS = ['#f3c24f', '#fcdcbd', '#c9b8ec', '#cfe3b2', '#d6e5f6', '#e5534b'];
/** All of it is on the floor by then: it is over while the last line is being read. */
const CONFETTI_MS = 2200;

/** The bits of paper, always the same ones: when each one starts, where it goes and how it turns. */
const BITS = Array.from({ length: 36 }, (_, i) => ({
  color: COLORS[i % COLORS.length],
  size: 0.8 + seeded(i + 160) * 0.5,
  wait: seeded(i + 80) * 500,
  takes: 1100 + seeded(i + 120) * 600,
  /** From one side of the room to the other, evenly, and how far it drifts. */
  x: (i * 0.618) % 1,
  drift: seeded(i) * 0.08 - 0.04,
  turn: seeded(i + 40) * Math.PI * 2,
}));

/**
 * The paper that falls in the room when a level is over. It is drawn on one canvas: as elements, the
 * browser had to work out the style of each bit again on every frame.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-level-confetti',
  host: { 'aria-hidden': 'true' },
  template: '<canvas #canvas></canvas>',
  styles: `
    :host {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
  `,
})
export class LevelConfetti {
  /** The level stopped: it stays in the air, and goes on from there. */
  readonly paused = input(false);
  /** There is none left. */
  readonly over = output<void>();

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  constructor() {
    let falls: ((on: boolean) => void) | undefined;
    effect(() => {
      falls ??= rain(this.canvas().nativeElement, () => this.over.emit());
      falls(!this.paused());
    });
    inject(DestroyRef).onDestroy(() => falls?.(false));
  }
}

/** Lets it all fall, frame by frame. Returns how to stop it, and how to go on. */
function rain(canvas: HTMLCanvasElement, over: () => void): (on: boolean) => void {
  let draw: ((ms: number) => void) | undefined;
  let frame = 0;
  let last = 0;
  let fallen = 0;
  const step = (now: number) => {
    // Not before this: with everything else in its place, it is measured only once.
    draw ??= drawer(canvas);
    if (last) fallen += now - last;
    last = now;
    draw(fallen);
    if (fallen < CONFETTI_MS) frame = requestAnimationFrame(step);
    else over();
  };
  return (on) => {
    cancelAnimationFrame(frame);
    last = 0;
    if (on) frame = requestAnimationFrame(step);
  };
}

/** How to draw it as it is some time after it started. */
function drawer(canvas: HTMLCanvasElement): (ms: number) => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => undefined;
  // No sharper than this: it never stands still.
  const dots = Math.min(devicePixelRatio, 2);
  const width = (canvas.width = canvas.clientWidth * dots);
  const height = (canvas.height = canvas.clientHeight * dots);
  // As big as it would be in the drawing, but never too small to be seen, and with its same ink.
  const style = getComputedStyle(canvas);
  const unit = parseFloat(style.getPropertyValue('--u')) || 1;
  const big = Math.max(13, unit * 19) * dots;
  ctx.strokeStyle = style.color;
  ctx.lineWidth = Math.max(1, unit * 1.6) * dots;
  ctx.lineJoin = 'round';

  return (ms) => {
    ctx.resetTransform();
    ctx.clearRect(0, 0, width, height);
    for (const { color, size, wait, takes, x, drift, turn } of BITS) {
      const part = (ms - wait) / takes;
      if (part < 0 || part > 1) continue;
      const long = big * size;
      const high = long * 0.62;
      // Faster and faster, showing one side and then the other.
      const down = part * (0.55 + 0.45 * part);
      ctx.resetTransform();
      ctx.translate((x + drift * part) * width, down * (height + 2 * long) - long);
      ctx.rotate(turn + part * 7);
      ctx.scale(1, Math.cos(turn + part * 13));
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.rect(-long / 2, -high / 2, long, high);
      ctx.fill();
      ctx.stroke();
    }
  };
}
