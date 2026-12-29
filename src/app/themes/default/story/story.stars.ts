import { ScriptedScene } from './story.levels';

/**
 * The stars of a level with a script: the same three in all of them, and none of them for just
 * looking on.
 *
 *  - `solved`: you got the last question of the level right, at whatever try.
 *  - `first`: you got it the first time, there or in the rematch.
 *  - `hard`: you won its hard round, that is the same idea with a turn more.
 *
 * Being wrong takes nothing away: it goes on just the same, and main keeps the star for you. None of
 * them asks to be fast, either. Pure logic (tested without TestBed). They are saved by name. The
 * saves from before that kept other three, and whoever had some has as many of these
 * (`starsBefore`: the spec goes through every old save).
 */
export type StarId = 'solved' | 'first' | 'hard';

export const STAR_IDS: readonly StarId[] = ['solved', 'first', 'hard'];
/** Of the ones that go with a question, those for whoever gets it right the first time. */
export const FIRST_TIME: ReadonlySet<StarId> = new Set(['first', 'hard']);

/** What each one is called: next to its empty place, and wherever it can be won. */
export const STAR_NAMES: Readonly<Record<StarId, string>> = {
  solved: 'la última pregunta',
  first: 'a la primera',
  hard: 'la difícil',
};

export interface LevelGoals {
  /** Every path the level saves. */
  paths: readonly string[];
  /** The one that is walked once the level is solved. */
  goal: string;
  /** What gave the first two stars there were before: any of these paths. The third was a question. */
  before: { saw: readonly string[]; fixed: readonly string[] };
  /** What there is to do in the hard round, as main tells it. */
  hard: string;
}

/** The way out was seen: whoever leaves then comes back to the question. */
export const WAY_OUT = 'way-out';
/** It was answered wrong: it is written down, or leaving and coming back would make it a first answer. */
export const MISSED = 'missed';

export const GOALS: Record<ScriptedScene, LevelGoals> = {
  prologue: {
    paths: [WAY_OUT, MISSED, 'main', 'worker'],
    goal: 'worker',
    before: { saw: ['main'], fixed: ['worker'] },
    hard: 'Dos fotos, y yo siempre libre.',
  },
  counter: {
    paths: [WAY_OUT, MISSED, 'main', 'worker'],
    goal: 'worker',
    before: { saw: ['main'], fixed: ['worker'] },
    hard: 'Que no pare ningún reloj.',
  },
  queue: {
    paths: [WAY_OUT, MISSED, 'seen', 'block'],
    goal: 'block',
    before: { saw: ['seen', 'block'], fixed: ['block'] },
    hard: 'La foto, con menos cortes.',
  },
  fan: {
    paths: [WAY_OUT, MISSED, 'main', 'worker'],
    goal: 'worker',
    before: { saw: ['main'], fixed: ['worker'] },
    hard: 'Dos preguntas, y las dos bien.',
  },
};

export interface Star {
  id: StarId;
  earned: boolean;
  /** What to do for it. */
  text: string;
}

export function starsOf(goals: LevelGoals, won: readonly string[]): Star[] {
  const asks: Record<StarId, string> = {
    solved: 'acertá la última pregunta del nivel.',
    first: 'acertá a la primera, acá o en la revancha.',
    hard: `ganá la difícil. ${goals.hard}`,
  };
  return STAR_IDS.map((id) => ({ id, earned: won.includes(id), text: asks[id] }));
}

/** What a save from before knows about a level. */
export interface StarFacts {
  walked: (pathId: string) => boolean;
  /** The last question was answered right. */
  challenge: boolean;
}

/**
 * The stars of a save from before: as many as there were. Whoever got the question right has that one.
 * The other two were for seeing it, and there is nothing like that any more: each one stands for one
 * of the others, and first for the one that is harder to get.
 */
export function starsBefore({ before }: LevelGoals, { walked, challenge }: StarFacts): StarId[] {
  const seen = [before.saw, before.fixed].filter((paths) => paths.some(walked)).length;
  const kept: StarId[] = ['hard', 'first'].slice(0, seen) as StarId[];
  return STAR_IDS.filter((id) => (id === 'solved' ? challenge : kept.includes(id)));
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
