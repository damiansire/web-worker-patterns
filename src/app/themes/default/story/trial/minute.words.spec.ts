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

  it('main dice cuánto duró de verdad y cuántos toques le llegaron tarde', () => {
    expect(words.afterBlock(2134, 0)).toBe('Estuve 2,1\xa0s con eso. La página no contestó.');
    expect(words.afterBlock(1960, 1)).toContain('Tocaste una vez');
  });

  it('un número largo se lee con puntos', () => {
    expect(words.totalText(412034)).toBe('412.034');
  });

  it('cada toque de la enorme cuenta el primo que sigue', () => {
    expect([1, 2, 3, 14].map(words.primeAt)).toEqual([2, 3, 5, 43]);
  });
});
