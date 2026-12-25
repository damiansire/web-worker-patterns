/// <reference lib="webworker" />
import { work } from './effort';

/**
 * Opens the closed boxes of lessons 09 and 10, one after the other. What is inside is a number: how
 * many turns of work it brings.
 *
 *   in:  number
 *   out: number   // the same one: that box is done
 */
addEventListener('message', ({ data: turns }: MessageEvent<number>) => {
  work(turns);
  postMessage(turns);
});
