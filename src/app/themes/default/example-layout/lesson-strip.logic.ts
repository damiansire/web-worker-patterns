import { Run } from '../../../core/services/photo-demo.service';

/** The whole strip, in ms: every strip has the same scale, whatever it shows. */
export const STRIP_MS = 2200;
/**
 * From here on a gap between two frames is a page that got stuck. Less may be the browser itself,
 * with main free: it takes a moment the first time that a worker paints.
 */
const STUCK_MS = 150;

/** So a job that takes nothing is still something to look at. */
const THINNEST = 10;
/** With a mark for every frame, on a phone or on a fast screen they would be a single black block. */
const MARKS_MS = 45;

/** A job as SVG paths: how long it was, marks where frames were, and a block where there was none. */
export function stripPaths({ ms, frames }: Pick<Run, 'ms' | 'frames'>) {
  const at = (t: number) => Math.min(Math.round(t), STRIP_MS);
  const moments = [0, ...frames, ms];
  const gaps = moments.slice(1).map((to, i) => [moments[i], to]);
  const marks: number[] = [];
  for (const t of frames) if (!marks.length || t - marks.at(-1)! >= MARKS_MS) marks.push(t);
  return {
    job: `M0 0H${Math.max(at(ms), THINNEST)}V100H0Z`,
    frames: marks.map((t) => `M${at(t)} 0V100`).join(''),
    stuck: gaps
      .filter(([from, to]) => to - from > STUCK_MS)
      .map(([from, to]) => `M${at(from)} 0H${at(to)}V100H${at(from)}Z`)
      .join(''),
  };
}
