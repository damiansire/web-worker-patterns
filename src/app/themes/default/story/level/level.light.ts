import type { Round } from '../story.taps';
import { LAMPS, Line } from './level.play';

/** Who the light of the room is on. */
export type Lit = 'main' | 'worker' | 'compositor' | 'both';

/**
 * Like on a stage, the light is on whoever acts: the one who is talking, and the worker for as long
 * as his clock goes. A note is said while main has the box, so it is on main. While the worker has
 * a box it is on him too, and the scene knows that by itself.
 */
export function whoActs(line: Line | null, round?: Round): Lit {
  if (line?.who === 'worker' || line?.who === 'compositor') return line.who;
  return round?.ticks && round.ticks.worker.length < LAMPS ? 'both' : 'main';
}
