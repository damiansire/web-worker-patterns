/** A tap that comes sooner than this after the last one, on the same spot, is one more of its row. */
const GOES_ON_MS = 700;
/** As far as a finger wanders without going anywhere. */
const SPOT_PX = 24;

type Tap = Pick<MouseEvent, 'timeStamp' | 'clientX' | 'clientY'>;

/**
 * Taps one after the other on the same spot are all for what was there with the first one. What
 * comes up under the finger meanwhile isn't for them: whoever is in a hurry would press it without
 * having seen it. Pure logic.
 */
export interface TapRow {
  tap(tap: Tap): void;
  /** Whether the last tap is for something that came up at `cameAt`, in the time of the page. */
  isFor(cameAt: number): boolean;
}

export function createTapRow(): TapRow {
  let started = -Infinity;
  let last: Tap = { timeStamp: -Infinity, clientX: 0, clientY: 0 };
  return {
    tap(tap) {
      const far = Math.hypot(tap.clientX - last.clientX, tap.clientY - last.clientY) > SPOT_PX;
      if (far || tap.timeStamp - last.timeStamp > GOES_ON_MS) started = tap.timeStamp;
      last = tap;
    },
    isFor: (cameAt) => started >= cameAt,
  };
}
