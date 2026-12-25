import { CUTS, finerThan, holdsTheLine, LINE_MS, price, Sliced, verdict } from './level.slices';

const cut = (sliced: Partial<Sliced>): Sliced => ({
  pieces: 25,
  longest: 88,
  stops: 120,
  waits: [],
  ...sliced,
});

describe('la caja en pedazos', () => {
  it('cada corte es una grilla cuadrada, y cada uno más fino que el anterior', () => {
    for (const n of CUTS) expect(Number.isInteger(Math.sqrt(n)), String(n)).toBe(true);
    expect([...CUTS].sort((a, b) => a - b)).toEqual(CUTS);
  });

  it('sostiene la raya el corte, no la suerte: manda el pedazo más largo', () => {
    expect(holdsTheLine(cut({ longest: 550, waits: [40] }))).toBe(false);
    expect(holdsTheLine(cut({ longest: 88, waits: [310] }))).toBe(true);
    expect(holdsTheLine(cut({ longest: LINE_MS }))).toBe(true);
  });

  it('después de uno que no alcanza sólo se ofrecen los más finos', () => {
    expect(finerThan(4)).toEqual([25, 100]);
    expect(finerThan(25)).toEqual([100]);
    expect(finerThan(100)).toEqual([]);
  });

  it('dice lo que pasó con los toques que hubo, y si no hubo, lo que habrían esperado', () => {
    const big = { pieces: 4, longest: 552 };
    expect(verdict(cut({ ...big, waits: [90, 540, 300] }))).toBe(
      'El que más esperó: 0,5\xa0s. Pasó la raya.',
    );
    expect(verdict(cut({ ...big, waits: [90, 30] }))).toBe(
      'Tuviste suerte: cada pedazo dura 0,6\xa0s.',
    );
    expect(verdict(cut(big))).toBe('No tocaste. Habrías esperado hasta 0,6\xa0s.');
    expect(verdict(cut({ waits: [12, 80] }))).toBe(
      'Ninguno pasó la raya. El peor esperó menos de 0,1\xa0s.',
    );
    expect(verdict(cut({ waits: [12, 160] }))).toBe(
      'Ninguno pasó la raya. El peor esperó 0,2\xa0s.',
    );
    expect(verdict(cut({}))).toBe('Ni un toque. Habrías esperado menos de 0,1\xa0s.');
  });

  it('apenas pasada la raya, lo dice con un decimal más', () => {
    expect(verdict(cut({ pieces: 4, longest: 552, waits: [228] }))).toBe(
      'El que más esperó: 0,23\xa0s. Pasó la raya.',
    );
  });

  it('si uno se pasó con pedazos cortos, no le echa la culpa a la caja', () => {
    expect(verdict(cut({ waits: [20, 640] }))).toBe('Uno esperó 0,6\xa0s, y no fue por un pedazo.');
  });

  it('parar cuesta, y lo que cuesta se midió: si es muy poco, no inventa un número', () => {
    expect(price(cut({ pieces: 100, stops: 494 }))).toBe('Eso sí: parar 99 veces costó 0,5\xa0s.');
    expect(price(cut({ stops: 122 }))).toBe('Eso sí: parar 24 veces costó 0,1\xa0s.');
    expect(price(cut({ stops: 40 }))).toBe('Y parar 24 veces casi no costó nada.');
  });

  it('todo lo que dice entra en un globo', () => {
    const waits = [[], [40], [160], [228], [640]];
    for (const pieces of CUTS) {
      for (const longest of [22, 88, 552]) {
        for (const w of waits) {
          const work = cut({ pieces, longest, waits: w });
          for (const line of [verdict(work), price(work)]) {
            expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(12);
          }
        }
      }
    }
  });
});
