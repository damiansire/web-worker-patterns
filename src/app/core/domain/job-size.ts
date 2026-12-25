import { PHOTO, Picture } from './workers/photo.pictures';
import { MIN_PASSES, PhotoJob, STRIPS } from './workers/photo.worker.logic';

/** About what a strip takes: a photo appears at the same pace, whatever its size. */
const STRIP_MS = 60;

/**
 * A photo that takes about `ms` to be fixed, where reading a point of it once takes `pointMs`. That
 * is how a job weighs the same on a fast laptop and on a slow phone. It says how much each strip is
 * worked, so whoever does it, main or a worker, does the very same.
 */
export function photoJob(ms: number, pointMs: number, picture: Picture, step: number): PhotoJob {
  const points = (PHOTO.width * PHOTO.height) / step ** 2;
  const strips = Math.min(STRIPS, Math.max(1, Math.round(ms / STRIP_MS)));
  const passes = Math.max(MIN_PASSES, Math.round(ms / (points * pointMs)));
  return { picture, step, passes: Array(strips).fill(passes) };
}
