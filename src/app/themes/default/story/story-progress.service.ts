import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { LearningProgressService } from '../../../core/services/learning-progress.service';
import { onStoredElsewhere, readStored, writeStored } from '../../../core/utils/safe-storage';
import {
  Chapter,
  CHAPTERS,
  findLevel,
  INTRO_ID,
  INTRO_STEP_IDS,
  Level,
  LEVELS,
  levelsOf,
  MINUTE_ID,
  PROLOGUE_ID,
  ScriptedScene,
  SIX_ID,
} from './story.levels';
import { NextStep, nextStep, PlayerFacts } from './story.next-step';
import {
  EMPTY_SAVE,
  hasPath,
  isEmpty,
  Mark,
  Milestone,
  parseSave,
  Round,
  SaveShape,
  serializeSave,
  StorySave,
  withFreeze,
  withLearned,
  withLesson,
  withMark,
  withPath,
  withRound,
  withStar,
  withTold,
  withTouch,
  withVisit,
} from './story.save';
import {
  countStars,
  GOALS,
  LevelGoals,
  nextStar,
  Star,
  STAR_IDS,
  STAR_NAMES,
  StarId,
  starsBefore,
  starsOf,
} from './story.stars';

export type { NextStep } from './story.next-step';

const SAVE_KEY = 'wwp-story';
/** Las marcas sueltas de antes del guardado único: se leen una vez, para no perder lo jugado. */
const LEGACY_KEYS: Record<string, string> = {
  [PROLOGUE_ID]: 'wwp-story-prologue',
  [INTRO_ID]: 'wwp-story-intro',
};

interface OwnLevel {
  paths: readonly string[];
  /** El camino que cuenta para superarlo. */
  goal: string;
  /** A level told in steps is done once every one of them is. */
  steps?: readonly string[];
}

/**
 * Los niveles que no son ejemplos del registry guardan sus caminos acá: el del
 * worker supera el prólogo; el de entrada, todos sus pasos (o `seen`, la marca
 * con la que lo guardaban las versiones de antes).
 */
const OWN: Record<string, OwnLevel> = {
  [PROLOGUE_ID]: { paths: GOALS.prologue.paths, goal: GOALS.prologue.goal },
  [INTRO_ID]: { paths: [...INTRO_STEP_IDS, 'seen'], goal: 'seen', steps: INTRO_STEP_IDS },
  [MINUTE_ID]: { paths: ['seen'], goal: 'seen' },
  [SIX_ID]: { paths: ['played'], goal: 'played' },
};

/** The goals (paths and stars) of a level, if it has a script: the others and the lessons have none. */
export function goalsOf(level: Level): LevelGoals | null {
  return GOALS[level.scene as ScriptedScene] ?? null;
}

/** Los niveles que dan estrellas. */
const SCORED = LEVELS.filter((l) => goalsOf(l));

const SHAPE: SaveShape = {
  // A level can save paths its mission doesn't know: those are kept here too.
  paths: {
    ...Object.fromEntries(SCORED.map((l) => [l.id, goalsOf(l)!.paths])),
    ...Object.fromEntries(Object.entries(OWN).map(([id, own]) => [id, own.paths])),
  },
  stars: STAR_IDS,
  challenges: SCORED.map((l) => l.id),
  lessons: LEVELS.filter((l) => !l.scene).map((l) => l.id),
  places: LEVELS.map((l) => l.id),
};

/** The only marks there are: done, half done (opened and left), or not started. */
export type LevelState = 'done' | 'half' | 'todo';

/** A level or a lesson as the list shows it. */
export interface IndexLevel {
  id: string;
  title: string;
  minutes: number;
  state: LevelState;
  /** Whether it is the one to do now: only one is. */
  isNext: boolean;
  /** Stars won (out of 3), or null if it gives none. */
  stars: number | null;
  /** The best round, where what is played are rounds. */
  best: Round | null;
  /** Why it is off the way, if it is. */
  aside: string | null;
  /** What the next one is called, in a level that is done but doesn't have them all. */
  missing: string | null;
}

/** A group of the list, with what is in it. */
export interface IndexChapter extends Chapter {
  levels: IndexLevel[];
}

function load(): StorySave {
  const raw = readStored(SAVE_KEY);
  if (raw) return parseSave(raw, SHAPE);
  const before: StorySave = { ...EMPTY_SAVE, stars: null };
  return Object.keys(LEGACY_KEYS)
    .filter((id) => readStored(LEGACY_KEYS[id]) === '1')
    .reduce((save, id) => withPath(save, id, OWN[id].goal), before);
}

/**
 * El progreso de la historia: qué está hecho, qué quedó por la mitad, cuántas
 * estrellas hay y adónde se sigue. Se guarda en el navegador, así todo espera
 * como se lo dejó; `reset` lo borra para jugar de cero.
 *
 * Los niveles del registry usan el progreso neutral (`LearningProgressService`:
 * una misión se cumple al recorrer sus caminos `pattern`). Lo que es propio de
 * este juego va en su guardado (`story.save.ts`). Las reglas son lógica pura;
 * acá solo se guarda el valor y se lo expone como signals: la lista, la portada y
 * la pantalla de cada nivel se actualizan solas.
 */
@Injectable({ providedIn: 'root' })
export class StoryProgress {
  private readonly learning = inject(LearningProgressService);
  private readonly save = signal<StorySave>(this.read());

  /** Estrellas ganadas en total y cuántas hay para ganar. */
  readonly stars = computed(() =>
    SCORED.reduce((total, level) => total + countStars(this.starsOf(level) ?? []), 0),
  );
  readonly maxStars = SCORED.length * STAR_IDS.length;
  /** Si ya se jugó algo: recién entonces tiene sentido ofrecer empezar de cero. */
  readonly started = computed(
    () =>
      !isEmpty(this.save()) ||
      SCORED.some((level) => goalsOf(level)!.paths.some((id) => this.isPathDone(level.id, id))),
  );
  /** What the player did to main, for the ending. */
  readonly tally = computed(() => this.save().tally);
  /** The best round of "Seis cajas" so far. */
  readonly best = computed(() => this.save().best);
  /** Every level was played, but for the ones that are off the way. */
  readonly levelsDone = computed(() => {
    const { isDone } = this.facts();
    return LEVELS.every((l) => !l.scene || !!l.aside || isDone(l.id));
  });
  /** How many lessons are not done yet. */
  readonly lessonsLeft = computed(
    () => LEVELS.filter((l) => !l.scene && !this.isDone(l.id)).length,
  );

  /** Where the big button of the home goes: the last thing opened, if half done, or the next. */
  readonly next = computed(() => nextStep(null, this.facts()));

  /** The freshest idea: the one of the last thing finished. */
  readonly lastIdea = computed(() => {
    const { learned } = this.save();
    const last = learned
      ? findLevel(learned)
      : [...LEVELS].reverse().find((l) => this.isDone(l.id));
    return last?.idea ?? null;
  });

  /** The list: each group with its levels or lessons, and how each one is going. */
  readonly chapters = computed<IndexChapter[]>(() =>
    CHAPTERS.map((chapter) => ({
      ...chapter,
      levels: levelsOf(chapter.key).map((l) => {
        const stars = this.starsOf(l);
        const next = stars && this.isDone(l.id) ? nextStar(stars) : null;
        return {
          id: l.id,
          title: l.title,
          minutes: l.minutes,
          state: this.stateOf(l.id),
          isNext: l.id === this.next().id,
          stars: stars ? countStars(stars) : null,
          best: l.id === SIX_ID ? this.best() : null,
          aside: l.aside ?? null,
          missing: next && STAR_NAMES[next.id],
        };
      }),
    })),
  );

  constructor() {
    const stop = onStoredElsewhere(SAVE_KEY, () => this.save.set(this.read()));
    inject(DestroyRef).onDestroy(stop);
  }

  /** The save, with the stars by name: one from before kept what they were given for. */
  private read(): StorySave {
    const save = load();
    if (save.stars) return save;
    const won = SCORED.map((level) => {
      const { id } = level;
      const before = starsBefore(goalsOf(level)!, {
        walked: (path) => hasPath(save, id, path) || this.learning.isPathDone(id, path),
        challenge: save.challenges.includes(id),
      });
      return [id, before] as const;
    });
    return { ...save, stars: Object.fromEntries(won) };
  }

  /** Whether a level is cleared or a lesson is done. */
  isDone(id: string): boolean {
    const own = OWN[id];
    if (own) {
      return (
        hasPath(this.save(), id, own.goal) ||
        !!own.steps?.every((step) => hasPath(this.save(), id, step))
      );
    }
    if (this.isLessonDone(id) || this.learning.isMissionDone(id)) return true;
    // The two saves say the same of a level. If only the one of this game is left, it is enough.
    const goals = SCORED.some((l) => l.id === id) && goalsOf(findLevel(id)!);
    return !!goals && hasPath(this.save(), id, goals.goal);
  }

  stateOf(id: string): LevelState {
    if (this.isDone(id)) return 'done';
    const { visited, paths } = this.save();
    const begun =
      visited.includes(id) ||
      !!paths[id]?.length ||
      SCORED.some((l) => l.id === id && this.starsOf(l)!.some((star) => star.earned));
    return begun ? 'half' : 'todo';
  }

  isPathDone(levelId: string, pathId: string): boolean {
    return hasPath(this.save(), levelId, pathId) || this.learning.isPathDone(levelId, pathId);
  }

  /** Registra un camino recorrido, si es uno de los del nivel. */
  completePath(levelId: string, pathId: string): void {
    const wasDone = this.isDone(levelId);
    if (!(levelId in OWN)) this.learning.completePath(levelId, pathId);
    if (SHAPE.paths[levelId]?.includes(pathId)) {
      this.store(withPath(this.save(), levelId, pathId));
    }
    if (!wasDone && this.isDone(levelId)) this.store(withLearned(this.save(), levelId));
  }

  /** A star of a level was won. */
  winStar(levelId: string, star: StarId): void {
    if (SHAPE.challenges.includes(levelId)) this.store(withStar(this.save(), levelId, star));
  }

  /** How a level went the last time it was played to the end, or null if nobody wrote it down. */
  markOf(levelId: string): Mark | null {
    return this.save().marks[levelId] ?? null;
  }

  /** A level was played to the end. `again`: by somebody who already had all of it. */
  leaveMark(levelId: string, last: number, again: boolean): void {
    this.store(withMark(this.save(), levelId, last, again ? 1 : 0));
  }

  /** A round of "Seis cajas" was played to the end. Returns the best one there was before it. */
  leaveRound(round: Round): Round | null {
    const best = this.best();
    this.store(withRound(this.save(), round));
    this.completePath(SIX_ID, 'played');
    return best;
  }

  isLessonDone(lessonId: string): boolean {
    return this.save().lessons.includes(lessonId);
  }

  /** Marca una lección como hecha. Devuelve si se cumplió recién ahora. */
  completeLesson(lessonId: string): boolean {
    if (!SHAPE.lessons.includes(lessonId) || this.isLessonDone(lessonId)) return false;
    this.store(withLearned(withLesson(this.save(), lessonId), lessonId));
    return true;
  }

  /** The player opened this level or lesson: that's where they are. */
  visit(id: string): void {
    if (SHAPE.places.includes(id)) this.store(withVisit(this.save(), id));
  }

  /** Adónde se sigue desde una pantalla: una sola regla para los niveles y las lecciones. */
  nextStep(fromId: string): NextStep {
    return nextStep(fromId, this.facts());
  }

  private facts(): PlayerFacts {
    return {
      // Whoever had already met main before «Un minuto» was the way in isn't sent back to the door.
      isDone: (id) => this.isDone(id) || (id === MINUTE_ID && this.isDone(INTRO_ID)),
      starsLeft: (id) => {
        const stars = this.starsOf(findLevel(id)!);
        return stars ? stars.length - countStars(stars) : 0;
      },
      isTold: (milestone) => this.isTold(milestone),
      at: this.save().at,
    };
  }

  isTold(milestone: Milestone): boolean {
    return this.save().told.includes(milestone);
  }

  /** The game already stopped to say this: it doesn't say it again. */
  tell(milestone: Milestone): void {
    this.store(withTold(this.save(), milestone));
  }

  /** A touch on main, on any screen. */
  countTouch(): void {
    this.store(withTouch(this.save()));
  }

  /** The page blocked for real, for `ms`. */
  countFreeze(ms: number): void {
    this.store(withFreeze(this.save(), ms));
  }

  /** Las tres estrellas de un nivel (ganadas o no), o null si el nivel no da estrellas. */
  starsOf(level: Level): Star[] | null {
    const goals = goalsOf(level);
    return goals && starsOf(goals, this.save().stars?.[level.id] ?? []);
  }

  /** Empezar de cero: olvida todo lo jugado, acá y en el progreso neutral. */
  reset(): void {
    this.store(EMPTY_SAVE);
    this.learning.reset();
  }

  private store(save: StorySave): void {
    if (save === this.save()) return;
    this.save.set(save);
    writeStored(SAVE_KEY, serializeSave(save));
  }
}
