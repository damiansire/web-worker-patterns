import { countPrimesFor } from './primes.worker.logic';

/** What main asks of the worker in lesson 05, as it arrives. */
export type Job = { box: 'heavy' } | { box: 'broken'; text: string } | { box: 'endless' };
export type Box = Job['box'];

/** The only two things the worker says: that it is halfway and that it finished. */
export type News = 'half' | 'done';

/** Half of the heavy box: the same wait on any device, because it is about waiting. */
const HALF_MS = 1800;
/**
 * The loop would take a whole core until somebody ends this worker. If nobody does, it is let go
 * after this, without a word: main, which only knows what it is told, cannot tell.
 */
const LOOP_MS = 5000;

/**
 * Three boxes for the same worker. The heavy one takes a while and says how it goes. The broken
 * one is a text cut short: reading it fails for real, and on purpose nobody catches it in here.
 * The endless one goes round and round and never says a thing.
 */
export function openBox(
  job: Job,
  say: (news: News) => void,
  now: () => number = () => performance.now(),
): void {
  switch (job.box) {
    case 'heavy':
      countPrimesFor(HALF_MS, now);
      say('half');
      countPrimesFor(HALF_MS, now);
      break;
    case 'broken':
      JSON.parse(job.text);
      break;
    case 'endless':
      for (const from = now(); now() - from < LOOP_MS;);
      return;
  }
  say('done');
}
