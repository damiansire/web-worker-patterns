/// <reference lib="webworker" />
import { fixPhoto, paintStrip, PhotoOrder, PhotoReport } from './photo.worker.logic';

/**
 * Fixes a photo on its own thread. It paints each strip itself, on the canvas the page lent it, so
 * the photo goes on appearing even while main is busy. One photo at a time.
 */
const report = (message: PhotoReport, transfer: Transferable[] = []) =>
  postMessage(message, transfer);

addEventListener('message', ({ data: { job, canvas } }: MessageEvent<PhotoOrder>) => {
  const start = performance.now();
  const strips = fixPhoto(job);
  const ctx = canvas?.getContext('2d');
  const next = () => {
    const { value: strip } = strips.next();
    if (!strip) return report({ type: 'done', ms: performance.now() - start });
    if (ctx) paintStrip(ctx, strip);
    else report({ type: 'strip', strip }, [strip.rows.buffer]);
    // What was painted is only seen when the thread is let go.
    setTimeout(next);
  };
  next();
});
