/**
 * What copying costs (example 15), with no Angular. It lives in `core/domain/` so that the
 * service and the drawing (`ui-primitives/clone-cost-chart`) share it: core never imports from
 * ui-primitives (rule `core-no-ui-primitives` of `.dependency-cruiser.cjs`).
 */

/** A box of `mb` megas kept main busy for `ms`. */
export interface CopyPoint {
  mb: number;
  ms: number;
}

/** Heavier and heavier boxes, all of them cut the same way. */
export interface CopyCurve {
  /** How many pieces the heaviest one comes in; the others, in proportion. */
  pieces: number;
  points: readonly CopyPoint[];
}

/**
 * The same amount of text, whole or cut in many objects. Its weight does not change with the
 * pieces: that way, what one curve costs over the other is only having to copy more objects.
 */
export function buildBox(mb: number, pieces: number): { i: number; text: string }[] {
  const text = 'x'.repeat((mb * 1024 * 1024) / pieces);
  return Array.from({ length: pieces }, (_, i) => ({ i, text }));
}

const RULERS = [20, 50, 100, 200, 500, 1000, 2000];

/** A round number of ms where `ms` fits. The chart uses only one, so its curves can be compared. */
export function rulerFor(ms: number): number {
  return RULERS.find((ruler) => ms <= ruler) ?? Math.ceil(ms / 1000) * 1000;
}

/** The one in the middle: a pause of the browser in one of the tries does not count. */
export function median(values: readonly number[]): number {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
}
