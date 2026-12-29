import { INTRO_STEP_IDS, IntroStepId } from '../story.levels';

/** The name of each step, for the list of steps. */
export const STEP_TITLES: Readonly<Record<IntroStepId, string>> = {
  hello: 'Qué es un hilo',
  code: 'Lee tu código',
  recap: 'Su vuelta',
};

/** Where the talk goes on: the first step not done yet, or the first one if they all are. */
export function firstMissing(isDone: (id: IntroStepId) => boolean): number {
  return Math.max(
    0,
    INTRO_STEP_IDS.findIndex((id) => !isDone(id)),
  );
}
