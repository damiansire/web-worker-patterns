import { TestBed } from '@angular/core/testing';
import { goalsOf, StoryProgress } from './story-progress.service';
import { INTRO_ID, INTRO_STEP_IDS, LEVELS, PROLOGUE_ID } from './story.levels';
import { FINALE_ID } from './story.next-step';
import { STAR_IDS } from './story.stars';

/** The service as it starts on a page load, with whatever is in the browser. */
const load = () => {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({});
  return TestBed.inject(StoryProgress);
};
const rowOf = (progress: StoryProgress, id: string) =>
  progress
    .chapters()
    .flatMap((chapter) => chapter.levels)
    .find((level) => level.id === id)!;

describe('StoryProgress', () => {
  beforeEach(() => localStorage.clear());
  afterAll(() => localStorage.clear());

  it('arranca en el primer nivel, sin nada jugado y con todo abierto', () => {
    const progress = load();
    expect(progress.started()).toBe(false);
    expect(progress.next()).toEqual({ id: INTRO_ID, label: 'Seguir: Conocé a main' });
    const rows = progress.chapters().flatMap((chapter) => chapter.levels);
    expect(rows.map((row) => row.id).sort()).toEqual(LEVELS.map((l) => l.id).sort());
    expect(rows.every((row) => row.state === 'todo')).toBe(true);
    expect(rows.filter((row) => row.isNext).map((row) => row.id)).toEqual([INTRO_ID]);
  });

  it('el nivel de entrada queda hecho al hacer todos sus pasos, no al llegar al último', () => {
    const progress = load();
    progress.visit(INTRO_ID);
    progress.completePath(INTRO_ID, INTRO_STEP_IDS[INTRO_STEP_IDS.length - 1]);
    expect(progress.isDone(INTRO_ID)).toBe(false);
    expect(progress.stateOf(INTRO_ID)).toBe('half');
    for (const step of INTRO_STEP_IDS) progress.completePath(INTRO_ID, step);
    expect(progress.isDone(INTRO_ID)).toBe(true);
    expect(progress.nextStep(INTRO_ID).id).toBe(PROLOGUE_ID);
  });

  it('quien ya lo había visto con el guardado de antes lo sigue teniendo hecho', () => {
    localStorage.setItem(
      'wwp-story',
      JSON.stringify({ version: 1, paths: { [INTRO_ID]: ['seen'] }, challenges: [] }),
    );
    expect(load().isDone(INTRO_ID)).toBe(true);
  });

  it('las estrellas de un guardado de antes se quedan, y de ahí en más valen las que se ganan', () => {
    const row = (progress: StoryProgress, id: string) => rowOf(progress, id).stars;
    const paths = { [PROLOGUE_ID]: ['main', 'worker'], '02-main-thread': ['block'] };
    localStorage.setItem(
      'wwp-story',
      JSON.stringify({ version: 1, paths, challenges: [PROLOGUE_ID] }),
    );
    const before = load();
    expect(row(before, PROLOGUE_ID)).toBe(3);
    expect(row(before, '02-main-thread')).toBe(2);

    // From here on, a path by itself doesn't give any.
    before.completePath('16-compositor-vs-main', 'main');
    before.winStar('01-setinterval-counter', 'fixed');
    const today = load();
    expect(row(today, PROLOGUE_ID)).toBe(3);
    expect(row(today, '02-main-thread')).toBe(2);
    expect(row(today, '01-setinterval-counter')).toBe(1);
    expect(row(today, '16-compositor-vs-main')).toBe(0);
    expect(today.stars()).toBe(6);
    today.reset();
    expect(load().stars()).toBe(0);
  });

  it('al volver otro día se sigue en lo que quedó por la mitad, con la última idea', () => {
    const before = load();
    before.visit(PROLOGUE_ID);
    before.completePath(PROLOGUE_ID, 'worker');
    before.visit('01-setinterval-counter');

    const today = load();
    expect(today.started()).toBe(true);
    expect(today.next().id).toBe('01-setinterval-counter');
    expect(rowOf(today, '01-setinterval-counter')).toMatchObject({ state: 'half', isNext: true });
    expect(today.lastIdea()).toBe('lo pesado, a un worker, y yo te atiendo');
  });

  it('guarda todos los caminos que piden las estrellas, y solo esos', () => {
    const progress = load();
    for (const level of LEVELS) {
      const goals = goalsOf(level);
      if (!goals) continue;
      for (const path of goals.paths) progress.completePath(level.id, path);
      progress.completePath(level.id, 'atajo');
    }
    const today = load();
    for (const level of LEVELS) {
      const goals = goalsOf(level);
      if (!goals) continue;
      expect(goals.paths.every((path) => today.isPathDone(level.id, path))).toBe(true);
      expect(today.isPathDone(level.id, 'atajo')).toBe(false);
    }
  });

  it('cómo salió un nivel se guarda para la próxima, también si ya se tenía entero', () => {
    const progress = load();
    expect(progress.markOf(PROLOGUE_ID)).toBeNull();
    progress.leaveMark(PROLOGUE_ID, 2400, false);
    expect(load().markOf(PROLOGUE_ID)).toEqual({ last: 2400, goes: 1 });
    // Played with an older version of the game: this can't be the first time.
    progress.leaveMark('02-main-thread', 25, true);
    expect(load().markOf('02-main-thread')).toEqual({ last: 25, goes: 2 });
  });

  it('una lección se abre, queda a medias y se marca al usarla', () => {
    const progress = load();
    const id = '04-offloading-computation';
    progress.visit(id);
    expect(rowOf(progress, id).state).toBe('half');
    const left = progress.lessonsLeft();
    expect(progress.completeLesson(id)).toBe(true);
    expect(progress.completeLesson(id)).toBe(false);
    expect(rowOf(progress, id).state).toBe('done');
    expect(progress.lessonsLeft()).toBe(left - 1);
    expect(progress.lastIdea()).toBe('el worker no va más rápido, pero me deja libre');
  });

  it('lo que se hace en otra pestaña cuenta en esta, y ninguna le borra lo suyo a la otra', () => {
    const here = load();
    here.completeLesson('08-shared-worker');
    // The other tab started from what was saved, and does one more lesson.
    const saved = JSON.parse(localStorage.getItem('wwp-story')!) as { lessons: string[] };
    saved.lessons.push('12-shared-array-buffer');
    localStorage.setItem('wwp-story', JSON.stringify(saved));
    dispatchEvent(new StorageEvent('storage', { key: 'wwp-story' }));
    expect(here.isLessonDone('12-shared-array-buffer')).toBe(true);

    here.visit('03-basic-communication');
    const later = load();
    expect(later.isLessonDone('08-shared-worker')).toBe(true);
    expect(later.isLessonDone('12-shared-array-buffer')).toBe(true);
  });

  it('con las 12 estrellas toca el final, una vez', () => {
    const progress = load();
    for (const step of INTRO_STEP_IDS) progress.completePath(INTRO_ID, step);
    for (const level of LEVELS) {
      if (!level.scene || level.id === INTRO_ID) continue;
      for (const path of ['main', 'worker', 'block']) progress.completePath(level.id, path);
      for (const star of STAR_IDS) progress.winStar(level.id, star);
    }
    expect(progress.stars()).toBe(progress.maxStars);
    expect(progress.nextStep('16-compositor-vs-main').id).toBe(FINALE_ID);
    progress.tell('finale');
    expect(progress.nextStep('16-compositor-vs-main').id).toBe('03-basic-communication');
    expect(load().isTold('finale')).toBe(true);
  });

  it('cuenta lo que se le hizo a main, y empezar de cero lo borra todo', () => {
    const progress = load();
    progress.countTouch();
    progress.countFreeze(1400);
    expect(progress.started()).toBe(false);
    expect(load().tally()).toEqual({ touches: 1, freezes: 1, frozenMs: 1400 });
    progress.visit(PROLOGUE_ID);
    progress.reset();
    expect(progress.started()).toBe(false);
    expect(load().tally()).toEqual({ touches: 0, freezes: 0, frozenMs: 0 });
  });
});
