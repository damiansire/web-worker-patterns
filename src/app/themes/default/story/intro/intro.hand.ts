import type { View } from '../level/level.layout';
import { HandAt, ON_BOX, ON_MAIN } from '../story.hand';
import type { Reply } from './intro.play';
import { SPOTS } from './intro.props';

/**
 * What the hand does in the room for each answer: the same as its button. The one of the cards that
 * come together is done on "tu página", and the page draws its own hand.
 */
export function handFor(id: Reply['id'], view: View): HandAt | null {
  switch (id) {
    case 'greet':
      return ON_MAIN;
    case 'box':
      return ON_BOX;
    case 'code': {
      // By its title, where there is nothing to read, and up to where main reads it.
      const { home, read } = SPOTS[view].sheet;
      return {
        gesture: 'drag',
        x: home.x + 96,
        y: home.y - 72,
        far: { x: read.x - home.x, y: read.y - home.y },
      };
    }
    default:
      return null;
  }
}
