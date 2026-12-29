import { ANGULAR_CODE } from '../../../core/domain/examples/angular-code';
import { EXAMPLES } from '../../../core/domain/examples/examples.registry';
import {
  CHAPTERS,
  findLevel,
  INTRO_ID,
  levelCrumb,
  LEVELS,
  LESSON_COUNT,
  levelsOf,
  MINUTE_ID,
  nextLevel,
  PLAYABLE_COUNT,
  previousLesson,
  PROLOGUE_ID,
  SIX_ID,
} from './story.levels';

const ids = (levels: readonly { id: string }[]) => levels.map((l) => l.id);

describe('story levels', () => {
  it('están los cuatro propios y cada ejemplo del registry, una sola vez', () => {
    expect(ids(LEVELS).sort()).toEqual(
      [MINUTE_ID, INTRO_ID, PROLOGUE_ID, SIX_ID, ...ids(EXAMPLES)].sort(),
    );
  });

  it('la lista va por grupos: los niveles, las cuatro que alcanzan, el resto y las de consulta', () => {
    expect(CHAPTERS.flatMap((chapter) => ids(levelsOf(chapter.key)))).toEqual(ids(LEVELS));
    expect(levelsOf('play').every((l) => l.scene)).toBe(true);
    expect(ids(levelsOf('play')).slice(0, 3)).toEqual([MINUTE_ID, INTRO_ID, PROLOGUE_ID]);
    expect(ids(levelsOf('play')).at(-1)).toBe(SIX_ID);
    expect(ids(levelsOf('enough'))).toEqual([
      '03-basic-communication',
      '04-offloading-computation',
      '05-error-handling',
      '06-lifecycle-termination',
    ]);
    // What almost nobody uses waits at the bottom.
    expect(ids(levelsOf('lookup'))).toContain('12-shared-array-buffer');
    expect(PLAYABLE_COUNT + LESSON_COUNT).toBe(LEVELS.length);
  });

  it('cada título dice qué se hace, cuánto dura y qué idea deja en doce palabras', () => {
    for (const level of LEVELS) {
      expect(level.title.length, level.id).toBeGreaterThan(0);
      expect(level.title.length, level.id).toBeLessThanOrEqual(23); // it fits on one line of the list
      expect(level.idea.split(' ').length, level.id).toBeLessThanOrEqual(12);
      expect(Number.isInteger(level.minutes) && level.minutes >= 1, level.id).toBe(true);
    }
    expect(new Set(LEVELS.map((l) => l.title)).size).toBe(LEVELS.length);
  });

  it('el que era la entrada sigue en la lista, al costado del camino y con su porqué', () => {
    const aside = LEVELS.filter((l) => l.aside);
    expect(ids(aside)).toEqual([INTRO_ID]);
    expect(aside[0].aside!.length).toBeLessThanOrEqual(23);
  });

  it('la miga dice el grupo y la posición adentro', () => {
    expect(levelCrumb(findLevel(MINUTE_ID)!)).toBe('Los niveles / Nivel 1 de 7');
    expect(levelCrumb(findLevel('02-main-thread')!)).toBe('Los niveles / Nivel 5 de 7');
    expect(levelCrumb(findLevel('04-offloading-computation')!)).toBe(
      'Las cuatro que alcanzan / Lección 2 de 4',
    );
  });

  it('la anterior de una lección es otra lección', () => {
    const lessons = ids(LEVELS.filter((l) => !l.scene));
    expect(previousLesson(lessons[0])).toBeNull();
    lessons.slice(1).forEach((id, i) => expect(previousLesson(id)?.id).toBe(lessons[i]));
    expect(previousLesson('no-existe')).toBeNull();
  });

  it('cada archivo del código de una lección dice cómo queda en Angular', () => {
    for (const { id } of LEVELS.filter((l) => !l.scene)) {
      const example = EXAMPLES.find((e) => e.id === id)!;
      expect(Object.keys(ANGULAR_CODE[id] ?? {}), id).toEqual(Object.keys(example.snippets));
      // At least one file really changes: a lesson that is all "same" has no Angular version.
      expect(
        Object.values(ANGULAR_CODE[id]).some((v) => v !== 'same'),
        id,
      ).toBe(true);
    }
  });

  it('el siguiente del último no existe', () => {
    expect(nextLevel(INTRO_ID)?.id).toBe(PROLOGUE_ID);
    expect(nextLevel(SIX_ID)?.id).toBe('03-basic-communication');
    expect(nextLevel(LEVELS[LEVELS.length - 1].id)).toBeNull();
  });
});
