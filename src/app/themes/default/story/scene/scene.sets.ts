import { CONTENT, DOOR_X, WORKER_AT } from './scene.art';

/**
 * Where things stand. Main never moves from his spot; the door and the worker's place do, so that
 * the same room works with the talk and the "tu página" window inside (`wide`), on a phone, where
 * the two of them have to fit in a narrow strip (`tall`), or three of them if the compositor comes
 * out between the two (`trio`) or another worker comes to the door (`pair`), where main shows the
 * turn he takes (`turn`), and at the home page (`home`).
 */
export interface SceneSet {
  /** Where the worker works. */
  worker: number;
  door: number;
  /** Where another one works, at the door, so that both of them are seen. */
  other: number;
  /**
   * Where main leaves a finished box, from his feet: small, where nothing covers it and it covers
   * nothing. With no room for it there, it doesn't stay.
   */
  done: { x: number; y: number; scale: number; stays: boolean };
  /** Where a box that slips from the worker ends, from his feet: on the side where it is seen. */
  slips: number;
  /**
   * Where the scissors wait, by the right side of the box that hangs: how far over its foot, and
   * how much they turn. With a window at that side, high and pointing down.
   */
  scissors: { up: number; tilt: number };
  /** Where the tray goes: its middle, its foot and its size. */
  tray: { x: number; y: number; scale: number };
  /** What always has to be in sight, in units of the drawing. */
  content: { x: number; y: number; w: number; h: number };
}

export type SetName = 'home' | 'wide' | 'turn' | 'tall' | 'trio' | 'pair';

/** Units of the drawing that the letters of the labels measure (`scene.scss`). */
const LABEL_LETTERS = 20;
/** Under this many px they are a guess, not a word. */
const LABEL_PX = 12.5;

/** How much the labels grow when a unit of the drawing measures `k` px, up to what fits on them. */
export const labelScale = (k: number) => Math.min(1.3, Math.max(1, LABEL_PX / (LABEL_LETTERS * k)));

const WIDE: SceneSet = {
  worker: 1130,
  door: 1222,
  other: 1230,
  done: { x: 150, y: 52, scale: 0.55, stays: true },
  slips: 74,
  scissors: { up: 88, tilt: -24 },
  tray: { x: 800, y: 518, scale: 1 },
  content: { x: -92, y: 44, w: 1416, h: 516 },
};
const TALL: SceneSet = {
  worker: 762,
  door: 818,
  other: 846,
  done: { x: -82, y: 58, scale: 0.5, stays: true },
  slips: -74,
  scissors: { up: 52, tilt: 14 },
  tray: { x: 616, y: 558, scale: 0.95 },
  content: { x: 338, y: 86, w: 564, h: 482 },
};

export const SETS: Readonly<Record<SetName, SceneSet>> = {
  home: {
    worker: WORKER_AT.x,
    door: DOOR_X,
    other: DOOR_X,
    done: { x: -132, y: 26, scale: 0.6, stays: false },
    slips: 74,
    scissors: { up: 52, tilt: 14 },
    tray: { x: 690, y: 520, scale: 1 },
    content: CONTENT,
  },
  wide: WIDE,
  // The ring he leaves on the floor, and its name, are lower than anything else.
  turn: { ...WIDE, content: { ...WIDE.content, h: 536 } },
  tall: TALL,
  // A bit wider: with a box on his head, his elbow gets further than the door.
  trio: { ...TALL, worker: 798, content: { ...TALL.content, w: 574 } },
  // The same for the one at the door, and the first one doesn't cover his face.
  pair: {
    ...TALL,
    worker: 732,
    other: 844,
    tray: { ...TALL.tray, x: 590 },
    content: { ...TALL.content, w: 600 },
  },
};
