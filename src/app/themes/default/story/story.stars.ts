import { ScriptedScene } from './story.levels';

/**
 * The stars of a level with a script: the same three in all of them, in the order they are won.
 *
 *  - `saw`: it happened to you. Main had the box and your page didn't answer.
 *  - `fixed`: you saw the way out work.
 *  - `knows`: another box came and you gave it to the right one, the first time. Whoever didn't has a
 *    rematch right there, with one more box.
 *
 * None of them asks to be fast. Pure logic (tested without TestBed). They are saved by name. The
 * saves from before that kept paths instead, and whoever had a star there keeps it
 * (`starsBefore`: the spec goes through every old save).
 */
export type StarId = 'saw' | 'fixed' | 'knows';

export const STAR_IDS: readonly StarId[] = ['saw', 'fixed', 'knows'];
/** Of the ones that go with a question, those for whoever gets it right the first time. */
export const FIRST_TIME: ReadonlySet<StarId> = new Set(['knows']);

export interface LevelGoals {
  /** Every path the level saves. */
  paths: readonly string[];
  /**
   * The paths that go with each of the first two stars. The first one is walked when it is won; in a
   * save from before the stars had a name, any of them gives it.
   */
  saw: readonly string[];
  fixed: readonly string[];
  /** What to do for each star, as main asks for it. The last one, in the rematch as well: it is another box. */
  asks: Readonly<Record<StarId, string>>;
}

/** The last question was answered wrong: it is written down, or leaving and coming back would make the next answer the first. */
export const MISSED = 'missed';

export const GOALS: Record<ScriptedScene, LevelGoals> = {
  prologue: {
    paths: ['main', 'worker', MISSED],
    saw: ['main'],
    fixed: ['worker'],
    asks: {
      saw: 'tocame mientras tengo la caja.',
      fixed: 'mirá la misma caja en manos de un worker.',
      knows: 'acertá a la primera quién hace lo pesado.',
    },
  },
  counter: {
    paths: ['main', 'worker', MISSED],
    saw: ['main'],
    fixed: ['worker'],
    asks: {
      saw: 'mirá qué luces se frenan cuando me cae la caja.',
      fixed: 'mirá las luces que marca el worker.',
      knows: 'acertá a la primera quién cambia la página.',
    },
  },
  queue: {
    paths: ['seen', 'block', MISSED],
    saw: ['seen', 'block'],
    fixed: ['block'],
    asks: {
      saw: 'tocá el botón mientras tengo la caja.',
      fixed: 'cortá la caja para que ningún toque pase la raya.',
      knows: 'acertá a la primera quién ordena la lista.',
    },
  },
  fan: {
    paths: ['main', 'worker', MISSED],
    saw: ['main'],
    fixed: ['worker'],
    asks: {
      saw: 'mirá qué se frena mientras tengo la caja.',
      fixed: 'mirá la misma caja en manos de un worker.',
      knows: 'acertá a la primera quién mueve lo que no para.',
    },
  },
};

/** What a save from before the stars had a name knows about a level. */
export interface StarFacts {
  walked: (pathId: string) => boolean;
  /** The last question was answered right. */
  challenge: boolean;
}

export interface Star {
  id: StarId;
  earned: boolean;
  /** What to do for it. */
  text: string;
}

/** The stars that a save from before they had a name had won. */
export function starsBefore(goals: LevelGoals, facts: StarFacts): StarId[] {
  const earned: Record<StarId, boolean> = {
    saw: goals.saw.some(facts.walked),
    fixed: goals.fixed.some(facts.walked),
    knows: facts.challenge,
  };
  return STAR_IDS.filter((id) => earned[id]);
}

export function starsOf(goals: LevelGoals, won: readonly string[]): Star[] {
  return STAR_IDS.map((id) => ({ id, earned: won.includes(id), text: goals.asks[id] }));
}

export function countStars(stars: readonly Star[]): number {
  return stars.filter((s) => s.earned).length;
}

/** The first one missing: the one main asks for in the scene. */
export function nextStar(stars: readonly Star[]): Star | null {
  return stars.find((s) => !s.earned) ?? null;
}

/** What main tells about the stars, when they are touched. */
export function starsTell(stars: readonly Star[]): string {
  const next = nextStar(stars);
  return next
    ? `Próxima estrella: ${next.text}`
    : 'Ya tenés las tres. Jugalo otra vez: te pido otra cosa.';
}
