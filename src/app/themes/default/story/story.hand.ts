import { MAIN_AT } from './scene/scene.art';
import { SetName, SETS } from './scene/scene.sets';

/**
 * Where the hand goes when it is the player's turn, and what it does there. It is only for when
 * there is one single thing to do, and it is done to something that is in sight: with several to
 * choose from it would be telling the answer. Pure logic; `story-hand.component.ts` draws it.
 */

/** A touch, two as on a door, several in a row, or taking something from there to somebody. */
export type Gesture = 'tap' | 'knock' | 'taps' | 'drag';

/** A hand over something of the room, in units of the drawing. */
export interface HandAt {
  gesture: Gesture;
  /** The tip of its finger. */
  x: number;
  y: number;
  /** In degrees. As it is drawn, it comes from below and from the right. */
  turn?: number;
  /** How far it takes what it drags. */
  far?: { x: number; y: number };
}

/** The box that hangs over main: by its corner, for the photo to be seen. */
export const ON_BOX: HandAt = { gesture: 'tap', x: MAIN_AT.x + 44, y: 176 };
/** Main himself: his cheek, away from his eyes. */
export const ON_MAIN: HandAt = { gesture: 'tap', x: MAIN_AT.x + 104, y: 394, turn: -50 };

/** In a level: the box and the door do the same as their buttons (`LevelPlay.onTouch`). */
export function handFor(choice: string, set: SetName): HandAt | null {
  if (choice === 'drop') return ON_BOX;
  if (choice === 'knock') return { gesture: 'knock', x: SETS[set].door - 16, y: 292 };
  return null;
}
