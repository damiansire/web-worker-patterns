/**
 * The story in levels: which ones there are, in what order and in which group. Pure logic,
 * tested without TestBed; what the player did is kept by `StoryProgress`.
 *
 * A level with a `scene` is played on its own screen. The ones without a scene are lessons:
 * a demo to use, with its code. Nothing is locked: the order is a suggestion.
 */
export type SceneId = 'intro' | 'prologue' | 'counter' | 'queue' | 'fan';
/** Las escenas que se juegan con un guion (`SCRIPTS`); el intro tiene su propia pantalla. */
export type ScriptedScene = Exclude<SceneId, 'intro'>;

export type ChapterKey = 'play' | 'enough' | 'more' | 'lookup';

export interface Chapter {
  key: ChapterKey;
  title: string;
  /** Why it is a group, in a few words. */
  note: string;
}

export interface Level {
  /** Id de ruta: el del ejemplo del registry, `conoce-a-main` o `prologo`. */
  id: string;
  chapter: ChapterKey;
  /** What you do in it: a verb or a question, never the name of an API. */
  title: string;
  scene: SceneId | null;
  /** What you take with you. Main repeats it when you come back another day. */
  idea: string;
  /** How long it takes, in whole minutes (see `scripts/measure-minutes.mjs`). */
  minutes: number;
}

export const PROLOGUE_ID = 'prologo';
/** El nivel de entrada: qué es main y de qué se encarga. */
export const INTRO_ID = 'conoce-a-main';

export const CHAPTERS: readonly Chapter[] = [
  { key: 'play', title: 'Los niveles', note: 'Se juegan, con estrellas' },
  { key: 'enough', title: 'Las cuatro que alcanzan', note: 'Para usar un worker' },
  { key: 'more', title: 'Para ir más lejos', note: 'En el orden que quieras' },
  { key: 'lookup', title: 'Para consultar', note: 'El día que te hagan falta' },
];

export const LEVELS: readonly Level[] = [
  {
    id: INTRO_ID,
    chapter: 'play',
    title: 'Conocé a main',
    scene: 'intro',
    idea: 'main hace una cosa por vez; lo demás espera en la bandeja',
    minutes: 2,
  },
  {
    id: PROLOGUE_ID,
    chapter: 'play',
    title: 'Main y su malabar',
    scene: 'prologue',
    idea: 'con main ocupado, los clics esperan',
    minutes: 2,
  },
  {
    id: '01-setinterval-counter',
    chapter: 'play',
    title: 'Tic, tac',
    scene: 'counter',
    idea: 'con main ocupado, su reloj se atrasa; el del worker, no',
    minutes: 2,
  },
  {
    id: '02-main-thread',
    chapter: 'play',
    title: 'La fila de main',
    scene: 'queue',
    idea: 'lo que tocás no se pierde: espera en orden',
    minutes: 2,
  },
  {
    id: '16-compositor-vs-main',
    chapter: 'play',
    title: 'Lo que no se congela',
    scene: 'fan',
    idea: 'algunas animaciones siguen aunque main esté ocupado',
    minutes: 2,
  },

  {
    id: '03-basic-communication',
    chapter: 'enough',
    title: 'Mandale una carta',
    scene: null,
    idea: 'con el worker se habla por mensajes',
    minutes: 2,
  },
  {
    id: '04-offloading-computation',
    chapter: 'enough',
    title: 'Pasale lo pesado',
    scene: null,
    idea: 'el worker no va más rápido: deja libre a main',
    minutes: 2,
  },
  {
    id: '05-error-handling',
    chapter: 'enough',
    title: 'Hacelo fallar',
    scene: null,
    idea: 'si el worker falla, main se entera y la página sigue',
    minutes: 2,
  },
  {
    id: '06-lifecycle-termination',
    chapter: 'enough',
    title: '¡Cortá!',
    scene: null,
    idea: 'a un worker se lo puede cortar en el medio',
    minutes: 2,
  },

  {
    id: '07-transferable-objects',
    chapter: 'more',
    title: '¿Copiar o dar?',
    scene: null,
    idea: 'dar un dato es casi gratis, pero te quedás sin él',
    minutes: 2,
  },
  {
    id: '15-clone-cost',
    chapter: 'more',
    title: 'La caja pesada',
    scene: null,
    idea: 'copiar algo grande para el worker también ocupa a main',
    minutes: 2,
  },
  {
    id: '10-worker-pool',
    chapter: 'more',
    title: 'Repartí las cajas',
    scene: null,
    idea: 'varios workers a la vez terminan antes',
    minutes: 2,
  },
  {
    id: '09-worker-limits',
    chapter: 'more',
    title: '¿Cuántas manos?',
    scene: null,
    idea: 'más workers que núcleos no terminan antes',
    minutes: 2,
  },
  {
    id: '11-backpressure-scheduling',
    chapter: 'more',
    title: 'Solo la última',
    scene: null,
    idea: 'si llegan muchos pedidos, alcanza con hacer el último',
    minutes: 2,
  },
  {
    id: '14-offscreen-canvas',
    chapter: 'more',
    title: 'Pintá con main ocupado',
    scene: null,
    idea: 'un worker también puede dibujar',
    minutes: 2,
  },

  {
    id: '08-shared-worker',
    chapter: 'lookup',
    title: 'Uno para dos pestañas',
    scene: null,
    idea: 'un mismo worker puede atender a varias pestañas',
    minutes: 2,
  },
  {
    id: '12-shared-array-buffer',
    chapter: 'lookup',
    title: 'Dos pintores, una pared',
    scene: null,
    idea: 'dos hilos en la misma memoria se pisan si no se turnan',
    minutes: 2,
  },
  {
    id: '13-graceful-degradation',
    chapter: 'lookup',
    title: '¿Y si no hay workers?',
    scene: null,
    idea: 'si el worker no arranca, lo hace main',
    minutes: 2,
  },
];

/** The steps of the entry level, in order. Its screen (`story.intro.logic.ts`) has the same ones. */
export const INTRO_STEP_IDS = [
  'hello',
  'code',
  'loop',
  'paint',
  'input',
  'freeze',
  'recap',
] as const;

export function findLevel(id: string): Level | undefined {
  return LEVELS.find((l) => l.id === id);
}

export function levelsOf(chapter: ChapterKey, levels: readonly Level[] = LEVELS): Level[] {
  return levels.filter((l) => l.chapter === chapter);
}

/** Where a level is, for the line above its title: "Las cuatro que alcanzan / Lección 1 de 4". */
export function levelCrumb(level: Level, levels: readonly Level[] = LEVELS): string {
  const chapter = CHAPTERS.find((c) => c.key === level.chapter)!;
  const mates = levelsOf(level.chapter, levels);
  const kind = level.scene ? 'Nivel' : 'Lección';
  return `${chapter.title} / ${kind} ${mates.indexOf(level) + 1} de ${mates.length}`;
}

/** The next one in the list (to play or to read), or null at the end. */
export function nextLevel(id: string, levels: readonly Level[] = LEVELS): Level | null {
  const i = levels.findIndex((l) => l.id === id);
  return i >= 0 && i + 1 < levels.length ? levels[i + 1] : null;
}

/** The lesson right before this one, or null if there is none. */
export function previousLesson(id: string, levels: readonly Level[] = LEVELS): Level | null {
  const before = levels[levels.findIndex((l) => l.id === id) - 1];
  return before && !before.scene ? before : null;
}

/** How many levels are played in a scene, and how many are lessons with a demo. */
export const PLAYABLE_COUNT = LEVELS.filter((l) => l.scene).length;
export const LESSON_COUNT = LEVELS.length - PLAYABLE_COUNT;
