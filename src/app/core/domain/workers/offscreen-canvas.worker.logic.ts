/**
 * The clock of example 14, painted frame by frame in the thread where it is created. Main and
 * the worker run this very same class: the only difference is who has to find the time.
 */

/** The colors, already resolved: a worker has no CSS. */
export interface ClockPalette {
  face: string;
  ink: string;
  hand: string;
}

/** The piece of the 2D context that is used: a canvas has it, an OffscreenCanvas and a fake too. */
export type Ctx2D = Pick<
  OffscreenCanvasRenderingContext2D,
  | 'clearRect'
  | 'beginPath'
  | 'arc'
  | 'moveTo'
  | 'lineTo'
  | 'closePath'
  | 'stroke'
  | 'fill'
  | 'fillText'
  | 'fillRect'
  | 'strokeRect'
  | 'fillStyle'
  | 'strokeStyle'
  | 'lineWidth'
  | 'lineCap'
  | 'lineJoin'
  | 'globalAlpha'
  | 'font'
  | 'textAlign'
>;

const FULL = Math.PI * 2;
/** A turn takes this long: fast enough to see at a glance that a hand stopped. */
const TURN_MS = 6000;

/** Where the hand points, from 0 (up) to a full turn. */
export function handTurn(elapsedMs: number): number {
  return ((elapsedMs % TURN_MS) / TURN_MS) * FULL;
}

/** The time as it is painted: '12,34 s'. */
export function clockText(elapsedMs: number): string {
  return `${(elapsedMs / 1000).toFixed(2).replace('.', ',')} s`;
}

export function drawClock(
  ctx: Ctx2D,
  elapsedMs: number,
  size: number,
  { face, ink, hand }: ClockPalette,
): void {
  const middle = size / 2;
  const radius = size * 0.47;
  const up = -Math.PI / 2;
  const to = up + handTurn(elapsedMs);
  const at = (angle: number, far: number) =>
    [middle + Math.cos(angle) * radius * far, middle + Math.sin(angle) * radius * far] as const;

  ctx.clearRect(0, 0, size, size);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(middle, middle, radius, 0, FULL);
  ctx.fillStyle = face;
  ctx.fill();

  // What has gone by of this turn.
  ctx.beginPath();
  ctx.moveTo(middle, middle);
  ctx.arc(middle, middle, radius, up, to);
  ctx.closePath();
  ctx.fillStyle = hand;
  ctx.globalAlpha = 0.35;
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.strokeStyle = ink;
  ctx.lineWidth = size * 0.014;
  ctx.beginPath();
  ctx.arc(middle, middle, radius, 0, FULL);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(...at((i / 12) * FULL, 0.88));
    ctx.lineTo(...at((i / 12) * FULL, 0.95));
    ctx.stroke();
  }

  ctx.lineWidth = size * 0.036;
  ctx.beginPath();
  ctx.moveTo(middle, middle);
  ctx.lineTo(...at(to, 0.8));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(middle, middle, size * 0.036, 0, FULL);
  ctx.fillStyle = ink;
  ctx.fill();

  // The time goes in a window over the hand: it can be read wherever the hand is.
  const text = clockText(elapsedMs);
  const wide = size * (0.03 + 0.075 * text.length);
  const window = [middle - wide / 2, middle + size * 0.13, wide, size * 0.18] as const;
  ctx.lineWidth = size * 0.014;
  ctx.lineJoin = 'round';
  ctx.fillStyle = face;
  ctx.fillRect(...window);
  ctx.strokeRect(...window);
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.font = `700 ${Math.round(size * 0.125)}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.fillText(text, middle, middle + size * 0.265);
}

/**
 * The time and the frames of a thread. The time counts from the same instant in all of them, so
 * two clocks that started together say the same. Injectable: the tests do not wait.
 */
export interface ThreadTime {
  now(): number;
  onNextFrame(run: () => void): number;
  cancelFrame(id: number): void;
}

export const realTime: ThreadTime = {
  now: () => performance.timeOrigin + performance.now(),
  onNextFrame: (run) => requestAnimationFrame(run),
  cancelFrame: (id) => cancelAnimationFrame(id),
};

export class ClockPainter {
  private startedAt = 0;
  private lastFrameAt = 0;
  private frameId = 0;
  private longestGap = 0;
  /** What it shows. */
  elapsedMs = 0;

  constructor(
    private readonly ctx: Ctx2D,
    private readonly size: number,
    private readonly palette: ClockPalette,
    private readonly time: ThreadTime = realTime,
  ) {
    this.paint();
  }

  /** Goes on from where it was, or as if it had started at `startedAt`. Returns when that is. */
  run(startedAt = this.time.now() - this.elapsedMs): number {
    this.stop();
    this.lastFrameAt = this.time.now();
    this.startedAt = startedAt;
    const frame = () => {
      const now = this.time.now();
      this.longestGap = Math.max(this.longestGap, now - this.lastFrameAt);
      this.lastFrameAt = now;
      this.elapsedMs = now - this.startedAt;
      this.paint();
      this.frameId = this.time.onNextFrame(frame);
    };
    this.frameId = this.time.onNextFrame(frame);
    return startedAt;
  }

  stop(): void {
    this.time.cancelFrame(this.frameId);
  }

  /** From now on, it looks for the longest it goes without painting. */
  watch(): void {
    this.longestGap = 0;
  }

  /** The longest it went without painting since `watch`, in ms. */
  gap(): number {
    return this.longestGap;
  }

  private paint(): void {
    drawClock(this.ctx, this.elapsedMs, this.size, this.palette);
  }
}
