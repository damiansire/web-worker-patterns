/// <reference lib="webworker" />
import { lengthFor, searchIn } from './search.worker.logic';

/**
 * Worker of lesson 11: looks for a text in a long list, one search at a time and in the order it
 * was asked. First it finds out how long the list has to be to take `ms` on this device.
 *
 *   in:  { command: 'prepare', ms: number }
 *   in:  { command: 'search', text: string }
 *   out: { type: 'found', text: string, things: string[] }
 */
let length = 0;

addEventListener('message', ({ data }: MessageEvent) => {
  if (data?.command === 'prepare') {
    length = lengthFor(Number(data.ms) || 0);
  } else if (data?.command === 'search') {
    const text = String(data.text ?? '');
    postMessage({ type: 'found', text, things: searchIn(length, text) });
  }
});
