/// <reference lib="webworker" />
import { drawLamps, LampPalette, LampsCommand, LampSize, LampsReport } from './lamps.worker.logic';

/**
 * The worker of "Tic, tac": its own setInterval lights its own row of lamps, and it paints them
 * itself on a canvas the page handed over. Nothing here waits for main: with main busy, the lamps
 * keep lighting. Each tick is reported with its hour, so the page can say how many there were.
 */
let ctx: OffscreenCanvasRenderingContext2D | null = null;
let size: LampSize = { width: 0, height: 0 };
let palette: LampPalette | null = null;
let total = 0;
let lit = 0;
let timer: ReturnType<typeof setInterval> | undefined;

const report = (message: LampsReport) => postMessage(message);

function paint(): void {
  if (ctx && palette) drawLamps(ctx, lit, total, size, palette);
}

function resize(next: LampSize): void {
  size = next;
  if (ctx) {
    ctx.canvas.width = size.width;
    ctx.canvas.height = size.height;
  }
  paint();
}

function start(everyMs: number): void {
  clearInterval(timer);
  lit = 0;
  paint();
  timer = setInterval(() => {
    lit += 1;
    paint();
    report({ type: 'tick', n: lit, at: performance.timeOrigin + performance.now() });
    if (lit >= total) clearInterval(timer);
  }, everyMs);
}

/** Asked to change the page, it tries for real: a worker has no `document`. */
function retitle(title: string): void {
  try {
    (self as unknown as { document: { title: string } }).document.title = title;
  } catch (error) {
    report({ type: 'no-page', reason: String(error) });
  }
}

addEventListener('message', ({ data }: MessageEvent<LampsCommand>) => {
  switch (data.type) {
    case 'init':
      ctx = data.canvas?.getContext('2d') ?? null;
      palette = data.palette;
      total = data.total;
      resize(data.size);
      break;
    case 'resize':
      resize(data.size);
      break;
    case 'start':
      start(data.everyMs);
      break;
    case 'retitle':
      retitle(data.title);
      break;
  }
});
