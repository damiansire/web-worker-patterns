/// <reference lib="webworker" />

/**
 * The other end of what main hands over (example 07): it keeps the last thing it got. If main
 * needs that one again, it gives it back the way it came: nothing is copied.
 *
 *   in:  { thing: unknown }   out: { arrived: true }
 *   in:  { back: true }       out: { thing: ArrayBuffer }
 */
let thing: unknown;

addEventListener('message', ({ data }: MessageEvent<{ thing: unknown } | { back: true }>) => {
  if ('back' in data) {
    postMessage({ thing }, [thing as ArrayBuffer]);
    thing = undefined;
    return;
  }
  thing = data.thing;
  postMessage({ arrived: true });
});
