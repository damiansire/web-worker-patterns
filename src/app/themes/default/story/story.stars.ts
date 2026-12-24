import { ScriptedScene } from './story.levels';

/**
 * The stars of a level with a script: the same three in all of them, in the order they are won.
 *
 *  - `saw`: it happened to you. Main had the box and your page didn't answer.
 *  - `fixed`: you saw the way out work.
 *  - `knows`: another box came and you gave it to the right one.
 *
 * None of them asks to be fast. Pure logic (tested without TestBed). The first two are paths in
 * the save, so the ones won before these three existed still count: whoever had a star keeps it
 * (the spec goes through every old save).
 */
export type StarId = 'saw' | 'fixed' | 'knows';

export const STAR_IDS: readonly StarId[] = ['saw', 'fixed', 'knows'];

export const STAR_NAMES: Readonly<Record<StarId, string>> = {
  saw: 'Lo viste',
  fixed: 'Lo arreglaste',
  knows: 'Sabés cuándo usarlo',
};

export interface LevelGoals {
  /** Every path the level saves. */
  paths: readonly string[];
  /** The paths that give each of the first two stars: any of them does. */
  saw: readonly string[];
  fixed: readonly string[];
  /** What to do for each star. */
  asks: Readonly<Record<StarId, string>>;
}

export const GOALS: Record<ScriptedScene, LevelGoals> = {
  prologue: {
    paths: ['main', 'worker'],
    saw: ['main'],
    fixed: ['worker'],
    asks: {
      saw: 'Tocá a main mientras está ocupado.',
      fixed: 'Mirá la misma caja en manos de un worker.',
      knows: 'Dale la próxima caja a quien corresponda.',
    },
  },
  counter: {
    paths: ['main', 'worker'],
    saw: ['main'],
    fixed: ['worker'],
    asks: {
      saw: 'Mirá qué luces se frenan cuando cae la caja.',
      fixed: 'Mirá las luces que marca el worker.',
      knows: 'Dale la próxima caja a quien corresponda.',
    },
  },
  queue: {
    paths: ['block'],
    saw: ['block'],
    fixed: ['block'],
    asks: {
      saw: 'Tocá el botón mientras main está ocupado.',
      fixed: 'Mirá la bandeja cuando la caja la hace un worker.',
      knows: 'Dale la próxima caja a quien corresponda.',
    },
  },
  fan: {
    paths: ['main', 'worker'],
    saw: ['main'],
    fixed: ['worker'],
    asks: {
      saw: 'Mirá qué sigue girando con main ocupado.',
      fixed: 'Mirá la misma caja en manos de un worker.',
      knows: 'Elegí quién mueve el cartel.',
    },
  },
};

/** Cuántos toques pide el reto de "Tic, tac": uno por tic. */
export const TICK_TOUCHES = 5;
/** Cuántos clics en fila pide el reto de "La fila de main". */
export const QUEUE_CLICKS = 5;

/** What is known about a level to count its stars. */
export interface StarFacts {
  /** The level is cleared. */
  solved: boolean;
  walked: (pathId: string) => boolean;
  /** The last question was answered right. */
  challenge: boolean;
}

export interface Star {
  id: StarId;
  earned: boolean;
  name: string;
  /** What to do for it. */
  text: string;
}

export function starsOf(goals: LevelGoals, facts: StarFacts): Star[] {
  const earned: Record<StarId, boolean> = {
    saw: goals.saw.some(facts.walked),
    fixed: facts.solved || goals.fixed.some(facts.walked),
    knows: facts.challenge,
  };
  return STAR_IDS.map((id) => ({
    id,
    earned: earned[id],
    name: STAR_NAMES[id],
    text: goals.asks[id],
  }));
}

export function countStars(stars: readonly Star[]): number {
  return stars.filter((s) => s.earned).length;
}

/** The first one missing: the one main asks for in the scene. */
export function nextStar(stars: readonly Star[]): Star | null {
  return stars.find((s) => !s.earned) ?? null;
}
