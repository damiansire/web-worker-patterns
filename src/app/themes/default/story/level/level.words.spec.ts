import { MEANINGS, pieces } from './level.words';

describe('level words', () => {
  it('separa las palabras raras y deja el resto como estaba', () => {
    const line = 'El ventilador no: lo mueve el compositor, otro hilo.';
    const cut = pieces(line);
    expect(cut.map((p) => p.text + (p.after ?? '')).join('')).toBe(line);
    expect(cut.filter((p) => p.meaning).map((p) => p.text)).toEqual(['compositor', 'hilo']);
  });

  it('el signo de después va pegado a su palabra', () => {
    expect(pieces('Esto es un hilo.').at(-1)).toMatchObject({ text: 'hilo', after: '.' });
    expect(pieces('¿Un worker?').at(-1)).toMatchObject({ text: 'worker', after: '?' });
    expect(pieces('el hilo y nada más')[1]).toMatchObject({ text: 'hilo', after: '' });
  });

  it('sólo palabras enteras, y cada una una vez', () => {
    expect(pieces('Los hilos y los tictac').every((p) => !p.meaning)).toBe(true);
    expect(pieces('un worker y otro worker').filter((p) => p.meaning)).toHaveLength(1);
    expect(pieces('sin nada raro')).toEqual([{ text: 'sin nada raro' }]);
  });

  it('se explican en un renglón, sin otra palabra rara más difícil adentro', () => {
    for (const meaning of MEANINGS) {
      expect(meaning.split(' ').length, meaning).toBeLessThanOrEqual(12);
      expect(meaning).not.toMatch(/compositor|event loop|thread/);
    }
  });
});
