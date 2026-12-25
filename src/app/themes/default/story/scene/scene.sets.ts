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
  /**
   * Where main leaves a finished box, from his feet: on the side where nothing is said. If that is
   * where the tray is, on the other one, and then it doesn't stay.
   */
  done: { x: number; y: number; scale: number; stays: boolean };
  /** How low the worker's words come out at his side: where nothing covers the scene. */
  says: number;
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
    done: { x: -186, y: 28, scale: 0.86, stays: false },
    says: 358,
    tray: { x: 690, y: 520, scale: 1 },
    content: CONTENT,
  },
  wide: {
    worker: 1130,
    door: 1222,
    done: { x: 196, y: 28, scale: 0.86, stays: true },
    says: 440,
    tray: { x: 800, y: 518, scale: 1 },
    content: { x: -92, y: 44, w: 1408, h: 516 },
  },
  tall: {
    worker: 762,
    door: 818,
    done: { x: -98, y: 58, scale: 0.5, stays: true },
    says: 358,
    tray: { x: 612, y: 556, scale: 0.82 },
    content: { x: 338, y: 86, w: 564, h: 482 },
  },
};
