/// <reference lib="webworker" />
import { countPrimesFor } from './primes.worker.logic';

/**
 * A long task in steps (example 06). Each step is a loop with no pause: in there this worker
 * cannot read a message that asks it to stop, and only `terminate()` cuts it. If nobody does,
 * it gets to the end and closes itself.
 *
 *   in:  { steps: number }
 *   out: { type: 'step', step: number }   // one per step done
 *   out: { type: 'done' }
 */
const STEP_MS = 700;

addEventListener('message', ({ data }: MessageEvent<{ steps: number }>) => {
  for (let step = 1; step <= data.steps; step++) {
    countPrimesFor(STEP_MS);
    postMessage({ type: 'step', step });
  }
  postMessage({ type: 'done' });
  self.close();
});
