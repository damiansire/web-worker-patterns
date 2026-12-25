/// <reference lib="webworker" />
import { BRIDGE } from '../bridge';
import { BridgePainter } from './bridge.worker.paint';
import { ClockPainter } from './offscreen-canvas.worker.logic';

/**
 * Lesson 14, from its own thread: it paints a clock and, on the bridge, itself. Both canvases are
 * on the page, but their control was given to this worker, which has its own
 * `requestAnimationFrame`: nothing here waits for main, except to know what main has to say.
 *
 *   in:  { type: 'init', canvas, palette } | { type: 'bridge', canvas, look }
 *        | { type: 'run', startedAt } | { type: 'stop' } | { type: 'watch' } | { type: 'gap' }
 *        | { type: 'go', order } | { type: 'map', has }
 *   out: { type: 'gap', ms }, the longest it went without painting the clock since 'watch'
 *        { type: 'walker', news }, in every frame that it moves on the bridge
 */
let clock: ClockPainter | undefined;
let bridge: BridgePainter | undefined;

addEventListener('message', ({ data }: MessageEvent) => {
  switch (data.type) {
    case 'init':
      clock = new ClockPainter(data.canvas.getContext('2d'), data.canvas.width, data.palette);
      break;
    case 'bridge':
      bridge = new BridgePainter(
        data.canvas.getContext('2d'),
        data.canvas.width / BRIDGE.width,
        data.look,
        (news) => postMessage({ type: 'walker', news }),
      );
      break;
    case 'run':
      clock?.run(data.startedAt);
      bridge?.run();
      break;
    case 'stop':
      clock?.stop();
      bridge?.stop();
      break;
    case 'go':
      bridge?.hear(data.order);
      break;
    case 'map':
      bridge?.giveMap(data.has);
      break;
    case 'watch':
      clock?.watch();
      break;
    case 'gap':
      postMessage({ type: 'gap', ms: clock?.gap() ?? 0 });
  }
});
