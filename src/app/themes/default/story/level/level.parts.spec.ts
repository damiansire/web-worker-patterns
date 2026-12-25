import { partsOf } from './level.parts';

describe('la ayuda de los niveles', () => {
  const names = (won: Parameters<typeof partsOf>[1]) => partsOf('fan', won).map(({ id }) => id);

  it('al compositor no lo nombra hasta que lo conociste', () => {
    expect(names([])).not.toContain('compositor');
    expect(names(['fixed'])).not.toContain('compositor');
    expect(names(['saw'])).toContain('compositor');
  });

  it('cada cosa se explica en una línea', () => {
    for (const { name, what } of partsOf('fan', ['saw'])) {
      expect(what.split(' ').length, name).toBeLessThanOrEqual(12);
    }
  });
});
