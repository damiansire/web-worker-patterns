import { CHAPTERS, Level, LEVELS, levelsOf } from './story.levels';
import { Milestone } from './story.save';

/** The ending has its own screen, at the same kind of address as a level. */
export const FINALE_ID = 'final';

/** Adónde lleva «Seguir». Con `id` en null, a la portada. */
export interface NextStep {
  id: string | null;
  label: string;
}

/** What has to be known about the player to say where to go. */
export interface PlayerFacts {
  isDone: (id: string) => boolean;
  /** Stars still to win in a level (0 in the ones that give none). */
  starsLeft: (id: string) => number;
  isTold: (milestone: Milestone) => boolean;
  /** Where the player was last. */
  at: string | null;
}

const goTo = (level: Level): NextStep => ({ id: level.id, label: `Seguir: ${level.title}` });

/** Every level and lesson, by group; in the group of `here`, first the ones that come after it. */
function inOrder(here: Level | undefined, levels: readonly Level[]): Level[] {
  return CHAPTERS.flatMap((chapter) => {
    const mates = levelsOf(chapter.key, levels);
    const after = here ? mates.indexOf(here) + 1 : 0;
    return [...mates.slice(after), ...mates.slice(0, after)];
  });
}

/**
 * Where "Seguir" goes from a screen, or from the home with `from` in null: always to
 * something that is missing.
 *
 *  1. From the home, the last thing that was opened, if it was left half done.
 *  2. What is new: levels first. Whoever is on a lesson keeps going with lessons, and the
 *     four that suffice come before the rest.
 *  3. The levels with a star left, and the ending once there is none.
 *  4. With nothing missing, home.
 */
export function nextStep(
  from: string | null,
  facts: PlayerFacts,
  levels: readonly Level[] = LEVELS,
): NextStep {
  const here = levels.find((l) => l.id === (from ?? facts.at));
  if (from === null && here && !facts.isDone(here.id)) return goTo(here);

  // The four that suffice are done: main says so at home, once.
  if (from !== null && here?.chapter === 'enough' && !facts.isTold('enough')) {
    if (levelsOf('enough', levels).every((l) => facts.isDone(l.id))) {
      return { id: null, label: 'Listo: ya podés usar un worker' };
    }
  }

  // "Seguir" never leads to the screen it is on.
  const others = inOrder(here, levels).filter((l) => l.id !== from);
  const lesson = others.find((l) => !l.scene && !facts.isDone(l.id));
  if (lesson && here && !here.scene) return goTo(lesson);

  const level = others.find((l) => l.scene && !facts.isDone(l.id));
  if (level) return goTo(level);

  const starred = others.find((l) => facts.starsLeft(l.id) > 0);
  if (starred) {
    const left = facts.starsLeft(starred.id);
    const missing = left === 1 ? 'Te falta una estrella' : `Te faltan ${left} estrellas`;
    return { id: starred.id, label: `${missing}: ${starred.title}` };
  }

  const allStars = levels.every((l) => facts.starsLeft(l.id) === 0);
  if (allStars && from !== FINALE_ID && !facts.isTold('finale')) {
    return { id: FINALE_ID, label: 'Ver el final' };
  }

  return lesson ? goTo(lesson) : { id: null, label: 'Volver al inicio' };
}
