/// <reference lib="webworker" />
import { paintHalf, sleep, someTime } from './wall.worker.logic';

/**
 * One of the two painters of example 12. The wall does not travel in the message: what arrives
 * is the same memory that main and the other painter have.
 *
 *   in:  { memory: SharedArrayBuffer, painter: 0 | 1, turns: boolean, paceMs: number }
 *   out: 'done'
 */
addEventListener('message', ({ data: { memory, painter, turns, paceMs } }: MessageEvent) => {
  const wall = new Int32Array(memory);
  for (const share of paintHalf(wall, painter, turns)) sleep(wall, someTime(paceMs, share));
  postMessage('done');
});
