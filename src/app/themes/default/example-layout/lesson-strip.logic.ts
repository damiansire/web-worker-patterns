import { Run } from '../../../core/services/compute-demo.service';

/** The whole strip, in ms: every strip has the same scale, whatever it shows. */
export const STRIP_MS = 2200;
/** From here on a gap between two frames is a page that got stuck. */
const STUCK_MS = 100;

/** So a job that takes nothing is still something to look at. */
const THINNEST = 10;

/** A job as SVG paths: how long it was, a mark per frame, and a block where there was none. */
export function stripPaths({ ms, frames }: Run) {
  const at = (t: number) => Math.min(Math.round(t), STRIP_MS);
  const moments = [0, ...frames, ms];
  const gaps = moments.slice(1).map((to, i) => [moments[i], to]);
  return {
    job: `M0 0H${Math.max(at(ms), THINNEST)}V100H0Z`,
    frames: frames.map((t) => `M${at(t)} 0V100`).join(''),
    stuck: gaps
      .filter(([from, to]) => to - from > STUCK_MS)
      .map(([from, to]) => `M${at(from)} 0H${at(to)}V100H${at(from)}Z`)
      .join(''),
  };
}
