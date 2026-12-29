/**
 * El guardado propio de la historia: lo que el progreso neutral
 * (`core/domain/learning`) no sabe porque es de este juego:
 *
 *  - los caminos recorridos en los niveles que no son ejemplos del registry (el
 *    de entrada, paso a paso, y el prólogo);
 *  - las estrellas de cada nivel, por su nombre;
 *  - las lecciones hechas: se marcan al usar su demo, no por entrar;
 *  - lo que se abrió, dónde se estaba y lo último que se terminó, para volver ahí;
 *  - lo que ya se festejó y cuánto se jugó con main, para el final;
 *  - cómo salió cada nivel la última vez, para compararlo con la próxima;
 *  - la mejor vuelta de «Seis cajas».
 *
 * Es un valor inmutable: cada operación devuelve uno nuevo. Lógica pura (se
 * testea sin TestBed); quien lee y escribe en el navegador es `StoryProgress`.
 */
export interface StorySave {
  /** Caminos recorridos por nivel propio: `{ prologo: ['main', 'worker'] }`. */
  paths: Readonly<Record<string, readonly string[]>>;
  /**
   * The stars won in each level, by name. Null in a save from before they were kept like this: then
   * they come out of the paths and the challenges (`starsBefore`).
   */
  stars: Readonly<Record<string, readonly string[]>> | null;
  /** From before the stars had a name: the levels whose last question was answered right. */
  challenges: readonly string[];
  /** Ids de las lecciones con la misión cumplida. */
  lessons: readonly string[];
  /** Levels and lessons ever opened: the ones opened but not done are half done. */
  visited: readonly string[];
  /** Where the player was last, and the last thing they finished. */
  at: string | null;
  learned: string | null;
  /** What the game already celebrated, to say it once. */
  told: readonly Milestone[];
  tally: Tally;
  /** The levels that were played to the end, by id. */
  marks: Readonly<Record<string, Mark>>;
  /** The best round of "Seis cajas" so far. */
  best: Round | null;
}

/** How a round of "Seis cajas" went. */
export interface Round {
  /** How many boxes went to a good place at the first try. */
  well: number;
  /** For how long the page didn't answer, in all. */
  stuckMs: number;
}

/** How a level went the last time: a number, that each level reads its own way. */
export interface Mark {
  last: number;
  /** How many times it was played to the end. */
  goes: number;
}

/** Moments the game stops to tell: the four lessons that suffice. */
export type Milestone = 'enough';

/** What the player did to main, counted for the ending. */
export interface Tally {
  touches: number;
  /** Times the page really blocked, and for how long in total. */
  freezes: number;
  frozenMs: number;
}

/** Qué se acepta en un guardado: lo demás se descarta al leerlo. */
export interface SaveShape {
  /** Los caminos válidos de cada nivel propio. */
  paths: Readonly<Record<string, readonly string[]>>;
  /** The names of the stars. */
  stars: readonly string[];
  /** The levels that give them. */
  challenges: readonly string[];
  /** Las lecciones que existen. */
  lessons: readonly string[];
  /** Every level and lesson: where the player can be. */
  places: readonly string[];
}

const NO_TALLY: Tally = { touches: 0, freezes: 0, frozenMs: 0 };

export const EMPTY_SAVE: StorySave = {
  paths: {},
  stars: {},
  challenges: [],
  lessons: [],
  visited: [],
  at: null,
  learned: null,
  told: [],
  tally: NO_TALLY,
  marks: {},
  best: null,
};

const VERSION = 1;
const MILESTONES: readonly Milestone[] = ['enough'];

export function withPath(save: StorySave, levelId: string, pathId: string): StorySave {
  const walked = save.paths[levelId] ?? [];
  if (walked.includes(pathId)) return save;
  return { ...save, paths: { ...save.paths, [levelId]: [...walked, pathId] } };
}

export function withStar(save: StorySave, levelId: string, star: string): StorySave {
  const won = save.stars?.[levelId] ?? [];
  if (won.includes(star)) return save;
  return { ...save, stars: { ...save.stars, [levelId]: [...won, star] } };
}

export function withLesson(save: StorySave, lessonId: string): StorySave {
  if (save.lessons.includes(lessonId)) return save;
  return { ...save, lessons: [...save.lessons, lessonId] };
}

/** The player opened a level or a lesson: it's where they are now. */
export function withVisit(save: StorySave, id: string): StorySave {
  if (save.at === id && save.visited.includes(id)) return save;
  const visited = save.visited.includes(id) ? save.visited : [...save.visited, id];
  return { ...save, visited, at: id };
}

/** The player just finished a level or a lesson: its idea is the freshest one. */
export function withLearned(save: StorySave, id: string): StorySave {
  return save.learned === id ? save : { ...save, learned: id };
}

export function withTold(save: StorySave, milestone: Milestone): StorySave {
  if (save.told.includes(milestone)) return save;
  return { ...save, told: [...save.told, milestone] };
}

export function withTouch(save: StorySave): StorySave {
  return { ...save, tally: { ...save.tally, touches: save.tally.touches + 1 } };
}

/** The page blocked for real, for `ms`. */
export function withFreeze(save: StorySave, ms: number): StorySave {
  if (!(ms > 0)) return save;
  const { touches, freezes, frozenMs } = save.tally;
  return {
    ...save,
    tally: { touches, freezes: freezes + 1, frozenMs: frozenMs + Math.round(ms) },
  };
}

/**
 * A level was played to the end, and it went like this. `before` is for whoever had already done it
 * when nobody wrote these down.
 */
export function withMark(save: StorySave, levelId: string, last: number, before = 0): StorySave {
  const goes = (save.marks[levelId]?.goes ?? before) + 1;
  return { ...save, marks: { ...save.marks, [levelId]: { last, goes } } };
}

/** Under this, one round is as long as the other: it is only how the computer was. */
const AS_LONG_MS = 500;

/** More boxes in their place; with as many, the page held for less. */
export function beats(round: Round, other: Round): boolean {
  if (round.well !== other.well) return round.well > other.well;
  return round.stuckMs < other.stuckMs - AS_LONG_MS;
}

/** A round of "Seis cajas" is over: it stays if it is the best one. */
export function withRound(save: StorySave, { well, stuckMs }: Round): StorySave {
  const round = { well, stuckMs: Math.round(stuckMs) };
  return save.best && !beats(round, save.best) ? save : { ...save, best: round };
}

export function hasPath(save: StorySave, levelId: string, pathId: string): boolean {
  return (save.paths[levelId] ?? []).includes(pathId);
}

/** Whether nothing was played yet. Touching main around doesn't count as playing. */
export function isEmpty(save: StorySave): boolean {
  return (
    !save.challenges.length &&
    !Object.values(save.stars ?? {}).some((won) => won.length) &&
    !save.lessons.length &&
    !save.visited.length &&
    !Object.keys(save.paths).length
  );
}

export function serializeSave(save: StorySave): string {
  return JSON.stringify({ version: VERSION, ...save });
}

/**
 * Lee un guardado. Nunca tira y nunca confía (igual que el del progreso
 * neutral): uno viejo, roto o editado a mano no puede dejar el juego en un
 * estado imposible. Lo que no se reconoce se descarta y el resto se conserva:
 * a un guardado de antes le faltan listas, y se lee igual.
 */
export function parseSave(raw: string | null, shape: SaveShape): StorySave {
  if (!raw) return EMPTY_SAVE;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY_SAVE;
  }
  if (!isRecord(data) || data['version'] !== VERSION) return EMPTY_SAVE;

  const paths: Record<string, string[]> = {};
  if (isRecord(data['paths'])) {
    for (const [levelId, walked] of Object.entries(data['paths'])) {
      const found = known(shape.paths[levelId] ?? [], walked);
      if (found.length) paths[levelId] = found;
    }
  }
  return {
    paths,
    stars: parseStars(data['stars'], shape),
    challenges: known(shape.challenges, data['challenges']),
    lessons: known(shape.lessons, data['lessons']),
    visited: known(shape.places, data['visited']),
    at: known(shape.places, [data['at']])[0] ?? null,
    learned: known(shape.places, [data['learned']])[0] ?? null,
    told: known(MILESTONES, data['told']),
    tally: parseTally(data['tally']),
    marks: parseMarks(data['marks'], shape.challenges),
    best: parseRound(data['best']),
  };
}

function parseRound(saved: unknown): Round | null {
  if (!isRecord(saved)) return null;
  const { well, stuckMs } = saved;
  return isCount(well) && isCount(stuckMs) ? { well: Math.round(well), stuckMs } : null;
}

function parseStars(saved: unknown, shape: SaveShape): StorySave['stars'] {
  if (!isRecord(saved)) return null;
  const stars: Record<string, string[]> = {};
  for (const id of shape.challenges) {
    const won = known(shape.stars, saved[id]);
    if (won.length) stars[id] = won;
  }
  return stars;
}

function parseMarks(saved: unknown, levels: readonly string[]): Record<string, Mark> {
  const marks: Record<string, Mark> = {};
  if (!isRecord(saved)) return marks;
  for (const id of levels) {
    const mark = saved[id];
    if (!isRecord(mark)) continue;
    const { last, goes } = mark;
    if (!isCount(last) || !isCount(goes) || !goes) continue;
    marks[id] = { last, goes: Math.round(goes) };
  }
  return marks;
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

function parseTally(saved: unknown): Tally {
  if (!isRecord(saved)) return NO_TALLY;
  const count = (value: unknown) => (isCount(value) ? Math.round(value) : 0);
  return {
    touches: count(saved['touches']),
    freezes: count(saved['freezes']),
    frozenMs: count(saved['frozenMs']),
  };
}

function known<T extends string>(valid: readonly T[], saved: unknown): T[] {
  return Array.isArray(saved) ? valid.filter((id) => saved.includes(id)) : [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
