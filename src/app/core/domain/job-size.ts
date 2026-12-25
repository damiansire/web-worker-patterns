/** What a short try found out: how far it counted primes, and in how long. */
export interface JobSample {
  limit: number;
  ms: number;
}

/** Below this the estimate means nothing: it is a handful of divisions. */
const SMALLEST = 100;

/**
 * How far to count primes so that it takes about `ms` on this device, from a short try. That
 * is how a job weighs the same on a fast laptop and on a slow phone. Trial division costs
 * about n^1.5 / ln n, so the limit is solved in a few rounds.
 */
export function limitFor(ms: number, sample: JobSample): number {
  let limit = sample.limit;
  for (let round = 0; round < 8; round++) {
    const growth = ((ms / sample.ms) * Math.log(limit)) / Math.log(sample.limit);
    limit = Math.max(SMALLEST, sample.limit * growth ** (2 / 3));
  }
  return Math.round(limit);
}
