/// <reference lib="webworker" />

/**
 * The other end of a heavy box (example 15). It only says that it got there: what is measured is
 * the copy, and that is done by main before the message leaves.
 *
 *   in:  the box, a list
 *   out: how many pieces it came in
 */
addEventListener('message', ({ data }: MessageEvent<unknown[]>) => postMessage(data.length));
