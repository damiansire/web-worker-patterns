/// <reference lib="webworker" />
import { Job, openBox } from './risky.worker.logic';

/**
 * The worker of lesson 05: it opens the box it is given and says how it goes. What fails in there
 * is not caught: it reaches main as an `error` event, and the worker is ready for the next box.
 */
addEventListener('message', ({ data }: MessageEvent<Job>) =>
  openBox(data, (news) => postMessage(news)),
);
