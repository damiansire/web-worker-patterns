import { CONTENT, DOOR_X, WORKER_AT } from './scene.art';

/**
 * Where things stand. Main never moves from his spot; the door and the worker's place do, so that
 * the same room works with the talk and the "tu página" window inside (`wide`), on a phone, where
 * the two of them have to fit in a narrow strip (`tall`), and at the home page (`home`).
 */
export interface SceneSet {
  /** Where the worker works. */
  worker: number;
  door: number;
  /** Where the tray goes: its middle, its foot and its size. */
  tray: { x: number; y: number; scale: number };
  /** What always has to be in sight, in units of the drawing. */
  content: { x: number; y: number; w: number; h: number };
}

export type SetName = 'home' | 'wide' | 'tall';

export const SETS: Readonly<Record<SetName, SceneSet>> = {
  home: {
    worker: WORKER_AT.x,
    door: DOOR_X,
    tray: { x: 690, y: 520, scale: 1 },
    content: CONTENT,
  },
  wide: {
    worker: 1130,
    door: 1222,
    tray: { x: 800, y: 518, scale: 1 },
    content: { x: -92, y: 44, w: 1408, h: 516 },
  },
  tall: {
    worker: 762,
    door: 818,
    tray: { x: 612, y: 556, scale: 0.82 },
    content: { x: 338, y: 86, w: 564, h: 482 },
  },
};
