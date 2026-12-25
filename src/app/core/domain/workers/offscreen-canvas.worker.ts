/// <reference lib="webworker" />
import { ClockPainter } from './offscreen-canvas.worker.logic';

/**
 * Paints the clock of example 14 from its own thread. The canvas is on the page, but its control
 * was given to this worker, which has its own `requestAnimationFrame`: nothing here waits for
 * main.
 *
 *   in:  { type: 'init', canvas, palette } | { type: 'run', startedAt } | { type: 'stop' }
 *        | { type: 'watch' } | { type: 'gap' }
 *   out: the longest it went without painting since 'watch', in ms (it answers 'gap')
 */
let clock: ClockPainter | undefined;

addEventListener('message', ({ data }: MessageEvent) => {
  switch (data.type) {
    case 'init':
      clock = new ClockPainter(data.canvas.getContext('2d'), data.canvas.width, data.palette);
      break;
    case 'run':
      clock?.run(data.startedAt);
      break;
    case 'stop':
      clock?.stop();
      break;
    case 'watch':
      clock?.watch();
      break;
    case 'gap':
      postMessage(clock?.gap() ?? 0);
  }
});
