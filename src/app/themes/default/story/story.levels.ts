/**
 * The story in levels: which ones there are, in what order and in which group. Pure logic,
 * tested without TestBed; what the player did is kept by `StoryProgress`.
 *
 * A level with a `scene` is played on its own screen. The ones without a scene are lessons:
 * a demo to use, with its code. Nothing is locked: the order is a suggestion.
 */
export type SceneId = 'minute' | 'intro' | 'prologue' | 'counter' | 'queue' | 'fan' | 'six';
/** The scenes played with a script (`LEVEL_SCRIPTS`); each of the others has its own screen. */
export type ScriptedScene = Exclude<SceneId, 'minute' | 'intro' | 'six'>;

export type ChapterKey = 'play' | 'enough' | 'more' | 'lookup';

export interface Chapter {
  key: ChapterKey;
  title: string;
  /** Why it is a group, in a few words. */
  note: string;
}

export interface Level {
  /** Id de ruta: el del ejemplo del registry, o uno de los propios de acá abajo. */
  id: string;
  chapter: ChapterKey;
  /** What you do in it: a verb or a question, never the name of an API. */
  title: string;
  scene: SceneId | null;
  /** What you take with you, as main says it when he closes it and when you come back another day. */
  idea: string;
  /**
   * It is off the way: in the list for whoever looks for it, with these few words, and "Seguir" never
   * goes there by itself.
   */
  aside?: string;
  /**
   * How long it takes, in whole minutes: played with the talk at its own pace, and everything there
   * is to read in it, code included, read once at that same pace (`story.pace.ts`).
   */
  minutes: number;
}

/** The way in: the player does by hand what main does all day. */
export const MINUTE_ID = 'un-minuto';
/** The same, told by main in his own time: it was the way in before. */
export const INTRO_ID = 'conoce-a-main';
export const PROLOGUE_ID = 'prologo';
/** The last one: six jobs, and who does each. */
export const SIX_ID = 'seis-cajas';

export const CHAPTERS: readonly Chapter[] = [
  { key: 'play', title: 'Los niveles', note: 'Se juegan, con estrellas' },
  { key: 'enough', title: 'Las cuatro que alcanzan', note: 'Para usar un worker' },
  { key: 'more', title: 'Para ir más lejos', note: 'En el orden que quieras' },
  { key: 'lookup', title: 'Para consultar', note: 'El día que te hagan falta' },
];

export const LEVELS: readonly Level[] = [
  {
    id: MINUTE_ID,
    chapter: 'play',
    title: 'Un minuto',
    scene: 'minute',
    idea: 'con algo pesado en las manos, no te contesto',
    minutes: 1,
  },
  {
    id: INTRO_ID,
    chapter: 'play',
    title: 'Conocé a main',
    scene: 'intro',
    idea: 'hago una cosa por vez; el resto espera',
    aside: 'Lo mismo, más despacio',
    minutes: 1,
  },
  {
    id: PROLOGUE_ID,
    chapter: 'play',
    title: 'Main y su malabar',
    scene: 'prologue',
    idea: 'lo pesado, a un worker, y yo te atiendo',
    minutes: 2,
  },
  {
    id: '01-setinterval-counter',
    chapter: 'play',
    title: 'Tic, tac',
    scene: 'counter',
    idea: 'un reloj parejo, en un worker',
    minutes: 1,
  },
  {
    id: '02-main-thread',
    chapter: 'play',
    title: 'La fila de main',
    scene: 'queue',
    idea: 'si se puede cortar, puedo yo; si no, un worker',
    minutes: 2,
  },
  {
    id: '16-compositor-vs-main',
    chapter: 'play',
    title: 'Lo que no se congela',
    scene: 'fan',
    idea: 'lo que no puede frenarse, con CSS',
    minutes: 2,
  },
  {
    id: SIX_ID,
    chapter: 'play',
    title: 'Seis cajas',
    scene: 'six',
    idea: 'lo pesado, al worker; lo de la página, yo',
    minutes: 1,
  },

  {
    id: '03-basic-communication',
    chapter: 'enough',
    title: 'Mandale una carta',
    scene: null,
    idea: 'con el worker hablo por mensajes',
    minutes: 2,
  },
  {
    id: '04-offloading-computation',
    chapter: 'enough',
    title: 'Pasale lo pesado',
    scene: null,
    idea: 'el worker no va más rápido, pero me deja libre',
    minutes: 2,
  },
  {
    id: '05-error-handling',
    chapter: 'enough',
    title: 'Hacelo fallar',
    scene: null,
    idea: 'un worker que falla avisa; si se calla, miro el reloj',
    minutes: 3,
  },
  {
    id: '06-lifecycle-termination',
    chapter: 'enough',
    title: '¡Cortá!',
    scene: null,
    idea: 'a un worker lo puedo cortar en el medio',
    minutes: 2,
  },

  {
    id: '07-transferable-objects',
    chapter: 'more',
    title: '¿Copiar o dar?',
    scene: null,
    idea: 'dar es casi gratis, pero me quedo sin la caja',
    minutes: 2,
  },
  {
    id: '15-clone-cost',
    chapter: 'more',
    title: 'La caja pesada',
    scene: null,
    idea: 'copiar algo grande para el worker también me ocupa',
    minutes: 2,
  },
  {
    id: '10-worker-pool',
    chapter: 'more',
    title: 'Repartí las cajas',
    scene: null,
    idea: 'con una fila, el que termina agarra la que sigue',
    minutes: 3,
  },
  {
    id: '09-worker-limits',
    chapter: 'more',
    title: '¿Cuántas manos?',
    scene: null,
    idea: 'si no queda lugar, más workers no terminan antes',
    minutes: 2,
  },
  {
    id: '11-backpressure-scheduling',
    chapter: 'more',
    title: 'Solo la última',
    scene: null,
    idea: 'mientras el worker trabaja, guardo solo el último pedido',
    minutes: 2,
  },
  {
    id: '14-offscreen-canvas',
    chapter: 'more',
    title: 'Pintá con main ocupado',
    scene: null,
    idea: 'un worker pinta solo, pero tu dedo lo oye main',
    minutes: 3,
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
    idea: 'dos hilos en la misma memoria, sin turnarse, se pisan',
    minutes: 2,
  },
  {
    id: '13-graceful-degradation',
    chapter: 'lookup',
    title: '¿Y si no hay workers?',
    scene: null,
    idea: 'si el worker no arranca, lo hago yo',
    minutes: 2,
  },
];

/** The steps of "Conocé a main", in order. What happens in them: `intro/intro.script.ts`. */
export const INTRO_STEP_IDS = ['hello', 'code', 'tray', 'busy', 'recap'] as const;
export type IntroStepId = (typeof INTRO_STEP_IDS)[number];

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
