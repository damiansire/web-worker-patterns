import { key } from './minute.desk';
import * as words from './minute.words';

const LINES = [
  ...Object.values(words).filter((value) => typeof value === 'string'),
  words.afterBlock(2034, 0),
  words.afterBlock(2034, 1),
  words.afterBlock(2034, 12),
];

describe('un minuto: lo que se lee', () => {
  it('cada línea entra en un vistazo: doce palabras como mucho', () => {
    for (const line of LINES) {
      const count = line.replaceAll('\xa0', '').trim().split(/\s+/).length;
      expect(count, line).toBeLessThanOrEqual(12);
    }
  });

  it('no nombra nada que haya que saber de antes', () => {
    for (const line of LINES) {
      expect(line, line).not.toMatch(/javascript|css|código|principal|event loop/i);
      // Un worker, sí: es la mano violeta, que se acaba de ver, y ahí mismo dice qué hace.
      if (/worker|hilo/.test(line)) expect(line).toMatch(/^La mano violeta .* Trabaja mientras/);
    }
  });

  it('main dice cuánto duró de verdad y cuántos toques le llegaron tarde', () => {
    expect(words.afterBlock(2134, 0)).toBe('Estuve 2,1\xa0s con eso. La página no contestó.');
    expect(words.afterBlock(1960, 1)).toContain('Tocaste una vez');
  });

  it('quien escucha la pantalla sabe qué foto es y cuánto le falta', () => {
    const huge = { id: 1, kind: 'huge', picture: 'beach' } as const;
    expect(words.labelOf(huge, 3)).toBe('Arreglar una foto, main en la playa: 3 de 14');
    expect(words.labelOf({ ...huge, kind: 'answer' }, 0)).toContain('arreglada');
  });

  it('un espacio no tiene letra, pero se dice', () => {
    expect(words.labelOf({ id: 1, ...key('z') }, 0)).toBe('La letra z');
    expect(words.labelOf({ id: 1, ...key(' ') }, 0)).toBe('Un espacio');
  });
});
