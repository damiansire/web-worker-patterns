import { inFlavor } from '../../../../core/domain/examples/code-flavor';
import { LEVEL_CODE } from './level.code';

/** What fits in a line of code on a phone 390 px wide, without cutting it. */
const PHONE_LINE = 43;

describe('level code', () => {
  const all = Object.entries(LEVEL_CODE).flatMap(([scene, steps]) =>
    steps.flatMap((step) =>
      (['js', 'angular'] as const).map((flavor) => ({ scene, flavor, ...inFlavor(step, flavor) })),
    ),
  );

  it('cada línea entra entera en un celular', () => {
    const cut = all.flatMap(({ scene, flavor, code }) =>
      code
        .split('\n')
        .filter((line) => line.length > PHONE_LINE)
        .map((line) => `${scene}, ${flavor}: ${line}`),
    );
    expect(cut).toEqual([]);
  });

  it('cada paso se cuenta en una frase corta', () => {
    for (const { note } of Object.values(LEVEL_CODE).flat()) {
      expect(note.split(' ').length, note).toBeLessThanOrEqual(12);
    }
  });

  it('cada paso lo cuenta quien lo hace: el worker, lo suyo', () => {
    const his = Object.values(LEVEL_CODE)
      .flat()
      .filter(({ file }) => file === 'worker.js');
    expect(his).not.toEqual([]);
    for (const { note } of his) expect(note).not.toMatch(/^Él |su hilo|me espera|solo mío/);
  });

  it('la línea que crea un worker se explica una sola vez, la primera', () => {
    for (const flavor of ['js', 'angular'] as const) {
      const explained = Object.entries(LEVEL_CODE)
        .filter(([, steps]) =>
          steps.some((step) => inFlavor(step, flavor).code.includes('el archivo de al lado')),
        )
        .map(([scene]) => scene);
      expect(explained).toEqual(['prologue']);
    }
  });

  it('el worker que se crea se despide, también en Angular', () => {
    for (const [scene, steps] of Object.entries(LEVEL_CODE)) {
      for (const flavor of ['js', 'angular'] as const) {
        const code = steps.map((step) => inFlavor(step, flavor).code).join('\n');
        const lives = scene === 'counter' && flavor === 'js'; // his clock goes on with the page
        if (code.includes('new Worker(') && !lives) expect(code).toContain('worker.terminate()');
      }
    }
  });
});
