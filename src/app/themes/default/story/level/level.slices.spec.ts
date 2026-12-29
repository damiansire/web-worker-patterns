import {
  CLOSE_CUTS,
  CUTS,
  fewestFor,
  holdsTheLine,
  LINE_MS,
  Sliced,
  verdict,
} from './level.slices';

const cut = (sliced: Partial<Sliced>): Sliced => ({
  pieces: 25,
  longest: 88,
  stops: 120,
  waits: [],
  ...sliced,
});

describe('la caja en pedazos', () => {
  it('de los cortes que se ofrecen alguno no alcanza y alguno sí, y van del más grueso al más fino', () => {
    const fewest = fewestFor(2200);
    expect(2200 / fewest).toBeLessThan(LINE_MS);
    expect(2200 / (fewest - 1)).toBeGreaterThanOrEqual(LINE_MS);
    for (const cuts of [CUTS, CLOSE_CUTS]) {
      expect([...cuts].sort((a, b) => a - b)).toEqual(cuts);
      expect(cuts[0]).toBeLessThan(fewest);
      expect(cuts.at(-1)).toBeGreaterThan(fewest);
    }
  });

  it('en la difícil está justo el mínimo, entre uno que no alcanza y otro que sobra', () => {
    expect(CLOSE_CUTS[1]).toBe(fewestFor(2200));
  });

  it('sostiene la raya el corte, no la suerte: manda el pedazo más largo', () => {
    expect(holdsTheLine(cut({ longest: 550, waits: [40] }))).toBe(false);
    expect(holdsTheLine(cut({ longest: 88, waits: [310] }))).toBe(true);
    expect(holdsTheLine(cut({ longest: LINE_MS }))).toBe(true);
  });

  it('dice lo que pasó con los toques que hubo, y si no hubo, lo que habrían esperado', () => {
    const big = { pieces: 4, longest: 552 };
    expect(verdict(cut({ ...big, waits: [90, 540, 300] }))).toBe(
      'Uno esperó 0,5\xa0s y pasó la raya.',
    );
    expect(verdict(cut({ ...big, waits: [90, 30] }))).toBe(
      'Tuviste suerte: cada uno dura 0,6\xa0s.',
    );
    expect(verdict(cut(big))).toBe('No tocaste. Habrías esperado hasta 0,6\xa0s.');
    expect(verdict(cut({ waits: [12, 160] }))).toMatch(/^Ninguno pasó la raya, y parar/);
    expect(verdict(cut({}))).toBe('Ni un toque. Habrías esperado menos de 0,1\xa0s.');
  });

  it('apenas pasada la raya, lo dice con un decimal más', () => {
    expect(verdict(cut({ pieces: 4, longest: 552, waits: [228] }))).toBe(
      'Uno esperó 0,23\xa0s y pasó la raya.',
    );
  });

  it('por unos milisegundos no se pasó: diría que esperó lo mismo que la raya', () => {
    const waits = [203];
    expect(verdict(cut({ pieces: 10, longest: 220, waits }))).toBe(
      'Tuviste suerte: cada uno dura 0,22\xa0s.',
    );
    expect(verdict(cut({ waits }))).toMatch(/^Ninguno pasó la raya/);
  });

  it('si uno se pasó con pedazos cortos, no le echa la culpa a la caja', () => {
    expect(verdict(cut({ waits: [20, 640] }))).toBe('Uno esperó 0,6\xa0s, y no fue por un pedazo.');
  });

  it('parar cuesta, y lo que cuesta se midió: si es muy poco, no inventa un número', () => {
    const waits = [40];
    expect(verdict(cut({ waits, pieces: 100, stops: 494 }))).toBe(
      'Ninguno pasó la raya, y parar 99 veces costó 0,5\xa0s.',
    );
    expect(verdict(cut({ waits, stops: 122 }))).toContain('parar 24 veces costó 0,1\xa0s');
    expect(verdict(cut({ waits, stops: 40 }))).toContain('parar 24 veces casi no costó.');
  });

  it('todo lo que dice entra en un globo, con la pregunta que viene si no alcanzó', () => {
    const waits = [[], [40], [160], [228], [640]];
    for (const pieces of CUTS) {
      for (const longest of [22, 88, 552]) {
        for (const w of waits) {
          const work = cut({ pieces, longest, waits: w });
          const line = verdict(work) + (holdsTheLine(work) ? '' : ' ¿En cuántos pedazos?');
          expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(12);
        }
      }
    }
  });
});
