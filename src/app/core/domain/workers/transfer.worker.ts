/// <reference lib="webworker" />

/**
 * The other end of a box of data (example 07): it keeps what it gets, and says how much it has.
 *
 *   in:  { box: ArrayBuffer }
 *   out: { bytes: number }
 */
let box: ArrayBuffer;

addEventListener('message', ({ data }: MessageEvent<{ box: ArrayBuffer }>) => {
  box = data.box;
  postMessage({ bytes: box.byteLength });
});
