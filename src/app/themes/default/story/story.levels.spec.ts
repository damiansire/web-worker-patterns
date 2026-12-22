import { ANGULAR_CODE } from '../../../core/domain/examples/angular-code';
import { EXAMPLES } from '../../../core/domain/examples/examples.registry';
import {
  chapterCount,
  chapterLabel,
  CHAPTERS,
  currentLevel,
  INTRO_ID,
  levelCrumb,
  LEVELS,
  levelState,
  LESSON_COUNT,
  nextLevel,
  PLAYABLE_COUNT,
  previousLesson,
  PROLOGUE_ID,
} from './story.levels';

describe('story levels', () => {
  it('arranca con el de entrada y el prólogo, y tiene un nivel por ejemplo del registry', () => {
    expect(LEVELS.slice(0, 2).map((l) => l.id)).toEqual([INTRO_ID, PROLOGUE_ID]);
    expect(LEVELS.slice(0, 2).every((l) => l.chapter === 'prologue')).toBe(true);
    expect(LEVELS.length).toBe(EXAMPLES.length + 2);
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length);
    LEVELS.forEach((l, i) => expect(l.n).toBe(i));
  });

  it('el capítulo 1 se juega con escena, en orden de capítulo', () => {
    const ch1 = LEVELS.filter((l) => l.chapter === 'understanding').map((l) => l.id);
    expect(ch1).toEqual(['01-setinterval-counter', '02-main-thread', '16-compositor-vs-main']);
    expect(LEVELS.filter((l) => l.chapter === 'understanding').every((l) => l.scene)).toBe(true);
  });

  it('la miga dice el capítulo y la posición del nivel adentro', () => {
    const byId = (id: string) => LEVELS.find((l) => l.id === id)!;
    expect(chapterLabel(CHAPTERS[0])).toBe('00. Prólogo');
    expect(levelCrumb(byId(INTRO_ID))).toBe('00. Prólogo / Nivel 1 de 2');
    expect(levelCrumb(byId('02-main-thread'))).toBe('01. Entender / Nivel 2 de 3');
    expect(levelCrumb(byId('08-shared-worker'))).toBe('02. Comunicar / Lección 2 de 2');
    // Todos los niveles tienen miga: ninguno queda sin capítulo.
    for (const level of LEVELS)
      expect(levelCrumb(level)).toMatch(/^\d\d\. .+ \/ (Nivel|Lección) \d+ de \d+$/);
  });

  it('cada nivel con escena se destraba al superar el anterior', () => {
    const done = new Set<string>();
    const isDone = (id: string) => done.has(id);
    const byId = (id: string) => LEVELS.find((l) => l.id === id)!;
    expect(levelState(byId(INTRO_ID), isDone)).toBe('open');
    expect(levelState(byId(PROLOGUE_ID), isDone)).toBe('open');
    expect(levelState(byId('01-setinterval-counter'), isDone)).toBe('locked');
    done.add(PROLOGUE_ID);
    expect(levelState(byId(PROLOGUE_ID), isDone)).toBe('done');
    expect(levelState(byId('01-setinterval-counter'), isDone)).toBe('open');
    expect(levelState(byId('02-main-thread'), isDone)).toBe('locked');
  });

  it('el de entrada no traba al prólogo, pero se marca al verlo', () => {
    const byId = (id: string) => LEVELS.find((l) => l.id === id)!;
    expect(levelState(byId(PROLOGUE_ID), () => false)).toBe('open');
    expect(levelState(byId(INTRO_ID), (id) => id === INTRO_ID)).toBe('done');
    expect(levelState(byId('01-setinterval-counter'), (id) => id === INTRO_ID)).toBe('locked');
  });

  it('los niveles sin escena son lecciones y se pueden abrir siempre', () => {
    const lesson = LEVELS.find((l) => !l.scene)!;
    expect(levelState(lesson, () => false)).toBe('lesson');
    expect(PLAYABLE_COUNT + LESSON_COUNT).toBe(LEVELS.length);
  });

  it('un capítulo de niveles cuenta los superados; uno de lecciones, cuántas tiene', () => {
    expect(chapterCount(['done', 'open', 'locked'])).toBe('1 de 3 niveles');
    expect(chapterCount(['lesson', 'lesson'])).toBe('2 lecciones');
  });

  it('la anterior de una lección es otra lección: nunca un nivel que puede estar bloqueado', () => {
    const lessons = LEVELS.filter((l) => !l.scene).map((l) => l.id);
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

  it('main se para en el primer nivel jugable sin superar', () => {
    expect(currentLevel(() => false).id).toBe(INTRO_ID);
    expect(currentLevel((id) => id === INTRO_ID).id).toBe(PROLOGUE_ID);
    expect(currentLevel((id) => id === PROLOGUE_ID).id).toBe('01-setinterval-counter');
    expect(currentLevel(() => true).id).toBe('16-compositor-vs-main');
  });

  it('el siguiente del último no existe', () => {
    expect(nextLevel(INTRO_ID)?.id).toBe(PROLOGUE_ID);
    expect(nextLevel(PROLOGUE_ID)?.id).toBe('01-setinterval-counter');
    expect(nextLevel(LEVELS[LEVELS.length - 1].id)).toBeNull();
  });
});
