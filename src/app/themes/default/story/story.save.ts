/**
 * El guardado propio de la historia: lo que el progreso neutral
 * (`core/domain/learning`) no sabe porque es de este juego:
 *
 *  - los caminos recorridos en los niveles que no son ejemplos del registry (el
 *    de entrada, paso a paso, y el prólogo);
 *  - los retos cumplidos, de cualquier nivel;
 *  - las lecciones hechas: se marcan al usar su demo, no por entrar;
 *  - lo que se abrió, dónde se estaba y lo último que se terminó, para volver ahí;
 *  - lo que ya se festejó y cuánto se jugó con main, para el final.
 *
 * Es un valor inmutable: cada operación devuelve uno nuevo. Lógica pura (se
 * testea sin TestBed); quien lee y escribe en el navegador es `StoryProgress`.
 */
export interface StorySave {
  /** Caminos recorridos por nivel propio: `{ prologo: ['main', 'worker'] }`. */
  paths: Readonly<Record<string, readonly string[]>>;
  /** Ids de los niveles con el reto cumplido. */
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
}

/** Moments the game stops to tell: the four lessons that suffice, and the ending. */
export type Milestone = 'enough' | 'finale';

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
  /** Los niveles que tienen reto. */
  challenges: readonly string[];
  /** Las lecciones que existen. */
  lessons: readonly string[];
  /** Every level and lesson: where the player can be. */
  places: readonly string[];
}

const NO_TALLY: Tally = { touches: 0, freezes: 0, frozenMs: 0 };

export const EMPTY_SAVE: StorySave = {
  paths: {},
  challenges: [],
  lessons: [],
  visited: [],
  at: null,
  learned: null,
  told: [],
  tally: NO_TALLY,
};

const VERSION = 1;
const MILESTONES: readonly Milestone[] = ['enough', 'finale'];

export function withPath(save: StorySave, levelId: string, pathId: string): StorySave {
  const walked = save.paths[levelId] ?? [];
  if (walked.includes(pathId)) return save;
  return { ...save, paths: { ...save.paths, [levelId]: [...walked, pathId] } };
}

export function withChallenge(save: StorySave, levelId: string): StorySave {
  if (save.challenges.includes(levelId)) return save;
  return { ...save, challenges: [...save.challenges, levelId] };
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

export function hasPath(save: StorySave, levelId: string, pathId: string): boolean {
  return (save.paths[levelId] ?? []).includes(pathId);
}

/** Whether nothing was played yet. Touching main around doesn't count as playing. */
export function isEmpty(save: StorySave): boolean {
  return (
    !save.challenges.length &&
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
    challenges: known(shape.challenges, data['challenges']),
    lessons: known(shape.lessons, data['lessons']),
    visited: known(shape.places, data['visited']),
    at: known(shape.places, [data['at']])[0] ?? null,
    learned: known(shape.places, [data['learned']])[0] ?? null,
    told: known(MILESTONES, data['told']),
    tally: parseTally(data['tally']),
  };
}

function parseTally(saved: unknown): Tally {
  if (!isRecord(saved)) return NO_TALLY;
  const count = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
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
