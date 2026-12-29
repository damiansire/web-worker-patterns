/// <reference lib="webworker" />
import { fixPhoto, paintStrip, PhotoOrder, PhotoReport, Strip } from './photo.worker.logic';

/**
 * Fixes a photo on its own thread. It paints each strip itself, on the canvas the page lent it, so
 * the photo goes on appearing even while main is busy. One photo at a time.
 */
const report = (message: PhotoReport, transfer: Transferable[] = []) =>
  postMessage(message, transfer);

/** The canvas he was lent last. */
let last: OffscreenCanvasRenderingContext2D | null = null;

addEventListener('message', ({ data: { job, canvas } }: MessageEvent<PhotoOrder>) => {
  const start = performance.now();
  const strips = fixPhoto(job);
  const ctx = canvas === 'same' ? last : (canvas?.getContext('2d') ?? null);
  last = ctx;
  // The first stroke on a canvas waits for main, and only then is it on the page. With this one,
  // that is nothing yet, the ones that matter don't need him: a canvas can come ahead of its job.
  ctx?.clearRect(0, 0, 1, 1);
  const painted: Strip[] = [];
  const next = () => {
    const { value: strip } = strips.next();
    if (!strip) {
      const ms = performance.now() - start;
      return report(
        { type: 'done', ms, painted },
        painted.map(({ rows }) => rows.buffer),
      );
    }
    if (ctx) {
      paintStrip(ctx, strip);
      painted.push(strip);
    } else report({ type: 'strip', strip }, [strip.rows.buffer]);
    // What was painted is only seen when the thread is let go.
    setTimeout(next);
  };
  next();
});
