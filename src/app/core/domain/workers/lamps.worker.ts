/// <reference lib="webworker" />
import { drawLamps, LampPalette, LampsCommand, LampSize, LampsReport } from './lamps.worker.logic';
import { fixPhoto } from './photo.worker.logic';

/**
 * The worker of "Tic, tac": its own setInterval lights its own row of lamps, and it paints them
 * itself on a canvas the page handed over. Nothing here waits for main: with main busy, the lamps
 * keep lighting. Each tick is reported with its hour, so the page can say how many there were.
 * But he is a thread too: with a heavy job of his own, it is his clock that waits.
 */
let ctx: OffscreenCanvasRenderingContext2D | null = null;
let size: LampSize = { width: 0, height: 0 };
let palette: LampPalette | null = null;
let total = 0;
let lit = 0;
let everyMs = 0;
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

function reset(): void {
  clearInterval(timer);
  everyMs = 0;
  lit = 0;
  paint();
}

function run(): void {
  clearInterval(timer);
  if (!everyMs || lit >= total) return;
  timer = setInterval(() => {
    lit += 1;
    paint();
    report({ type: 'tick', n: lit, at: performance.timeOrigin + performance.now() });
    if (lit >= total) clearInterval(timer);
  }, everyMs);
}

// It isn't there: a worker has no page. Declared so that what touches it can be tried for real.
declare const document: { title: string; body: { style: { background: string } } };

/** Asked to change the page, it tries, and tells what it ran into. */
function attempt(change: () => void): void {
  try {
    change();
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
      report({ type: 'ready' });
      break;
    case 'resize':
      resize(data.size);
      break;
    case 'start':
      reset();
      everyMs = data.everyMs;
      run();
      break;
    case 'hold':
      if (data.on) clearInterval(timer);
      else run();
      break;
    case 'reset':
      reset();
      break;
    case 'work': {
      const strips = fixPhoto(data.job);
      while (!strips.next().done);
      report({ type: 'worked' });
      break;
    }
    case 'retitle':
      attempt(() => (document.title = data.title));
      break;
    case 'tint':
      attempt(() => (document.body.style.background = data.color));
      break;
  }
});
