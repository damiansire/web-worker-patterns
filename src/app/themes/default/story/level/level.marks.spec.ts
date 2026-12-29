import type { ScriptedScene } from '../story.levels';
import { MARKS } from './level.marks';

/** Every mark each level can leave, and the one of whoever played before there were any. */
const CAN_BE: Record<ScriptedScene, readonly (number | null)[]> = {
  prologue: [null, 0, 1210, 2402],
  counter: [null, 0, 2199, 2310],
  queue: [null, 12, 14, 25, 100],
  fan: [null, 0, 1, 2],
};

describe('cómo salió un nivel, al lado de la vez pasada', () => {
  it.each(Object.keys(CAN_BE) as ScriptedScene[])('%s: siempre entra en un globo', (scene) => {
    for (const now of CAN_BE[scene]) {
      if (now === null) continue;
      expect(MARKS[scene].text(now)).not.toMatch(/undefined|NaN|^$/);
      for (const last of CAN_BE[scene]) {
        const line = MARKS[scene].compare(now, last);
        expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(12);
        expect(line, line).toMatch(/^\p{Lu}.*[.?]$/u);
        expect(line).not.toMatch(/undefined|NaN/);
        expect(line.includes('la vez pasada') || line.includes('La vez pasada')).toBe(
          last !== null,
        );
      }
    }
  });

  it('esperar menos es mejor, y nada es lo mejor que hay', () => {
    const { compare, text } = MARKS.prologue;
    expect(compare(0, 2400)).toBe(
      'Estuve siempre libre. La vez pasada te dejé 2,4\xa0s esperando.',
    );
    expect(compare(1200, 2400)).toBe('Estuve 1,2\xa0s sin atenderte. La vez pasada, 2,4\xa0s.');
    expect(compare(1200, 0)).toBe('Estuve 1,2\xa0s sin atenderte. La vez pasada, nada.');
    // Two times that are read the same are the same.
    expect(compare(2440, 2360)).toBe(
      'Estuve 2,4\xa0s sin atenderte, como la vez pasada. ¿Habrá otra forma?',
    );
    expect(compare(0, 0)).toBe('Estuve siempre libre, como la vez pasada. Mejor no se puede.');
    expect(text(2400)).toBe('2,4\xa0s sin contestarte');
  });

  it('un reloj que paró se compara con otro que paró, o con ninguno', () => {
    const { compare } = MARKS.counter;
    expect(compare(0, 2200)).toBe('Ningún reloj paró. La vez pasada, uno paró 2,2\xa0s.');
    expect(compare(2200, 0)).toBe('Un reloj paró 2,2\xa0s. La vez pasada, ninguno.');
  });

  it('con menos pedazos es mejor, hasta donde se puede', () => {
    const { compare } = MARKS.queue;
    expect(compare(14, 25)).toBe('Alcanzó con 14 pedazos. La vez pasada, 25. ¿Y con menos?');
    expect(compare(50, 14)).toBe('Alcanzó con 50 pedazos. La vez pasada bastaron 14.');
    expect(compare(12, 12)).toBe('Alcanzó con 12, como la vez pasada. Menos no se puede.');
    expect(compare(14, null)).toBe('Alcanzó con 14 pedazos. ¿Y con menos?');
  });

  it('de las dos preguntas, cuántas se acertaron', () => {
    const { compare } = MARKS.fan;
    expect(compare(2, 1)).toBe('Acertaste las dos. La vez pasada, una.');
    expect(compare(0, 0)).toBe('No acertaste ninguna, como la vez pasada.');
    // The first time there is nothing to compare with, but there is something left to do.
    expect(compare(1, null)).toBe('Acertaste una. ¿Y las dos?');
    expect(compare(2, null)).toBe('Acertaste las dos. Mejor no se puede.');
  });
});
