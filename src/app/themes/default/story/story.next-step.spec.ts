import { INTRO_ID, LEVELS, MINUTE_ID, PROLOGUE_ID, SIX_ID } from './story.levels';
import { nextStep, ONE_MORE_ID, PlayerFacts } from './story.next-step';
import { Milestone } from './story.save';

/** The ones that are on the way. */
const LEVEL_IDS = LEVELS.filter((l) => l.scene && !l.aside).map((l) => l.id);
const LESSON_IDS = LEVELS.filter((l) => !l.scene).map((l) => l.id);
const SCORED = LEVEL_IDS.filter((id) => ![MINUTE_ID, SIX_ID].includes(id));

/** A player who did `done`; `left` says how many stars are missing in the levels already done. */
function player(
  done: readonly string[],
  extra: { left?: Record<string, number>; told?: Milestone[]; at?: string } = {},
): PlayerFacts {
  return {
    isDone: (id) => done.includes(id),
    starsLeft: (id) =>
      SCORED.includes(id) ? (extra.left?.[id] ?? (done.includes(id) ? 0 : 3)) : 0,
    isTold: (milestone) => (extra.told ?? []).includes(milestone),
    at: extra.at ?? null,
  };
}

describe('next step', () => {
  it('sin nada jugado, la portada manda al primer nivel', () => {
    expect(nextStep(null, player([]))).toEqual({ id: MINUTE_ID, label: 'Seguir: Un minuto' });
  });

  it('desde un nivel, el que sigue; si se salteó uno, vuelve a buscarlo', () => {
    expect(nextStep(MINUTE_ID, player([MINUTE_ID])).id).toBe(PROLOGUE_ID);
    const last = LEVEL_IDS.filter((id) => id !== SIX_ID);
    expect(nextStep('16-compositor-vs-main', player(last)).label).toBe('Seguir: Seis cajas');
    const skipped = LEVEL_IDS.filter((id) => id !== '01-setinterval-counter');
    expect(nextStep('16-compositor-vs-main', player(skipped)).id).toBe('01-setinterval-counter');
    // Whoever went straight to the last one, by the small door of the home.
    expect(nextStep(SIX_ID, player([SIX_ID])).id).toBe(MINUTE_ID);
  });

  it('la portada manda a lo que quedó por la mitad', () => {
    const half = player([MINUTE_ID, PROLOGUE_ID], { at: '04-offloading-computation' });
    expect(nextStep(null, half)).toEqual({
      id: '04-offloading-computation',
      label: 'Seguir: Pasale lo pesado',
    });
    // Once it is done, it goes on from there and not from the beginning.
    const finished = player([PROLOGUE_ID], { at: PROLOGUE_ID });
    expect(nextStep(null, finished).id).toBe('01-setinterval-counter');
  });

  it('a lo que quedó al costado del camino no manda nunca, salvo que se lo haya dejado a medias', () => {
    const aside = LEVELS.filter((l) => l.aside).map((l) => l.id);
    expect(aside).toEqual([INTRO_ID]);
    const everythingElse = player([...LEVEL_IDS, ...LESSON_IDS], { told: ['enough'] });
    expect(nextStep(null, everythingElse).id).toBeNull();
    expect(nextStep(null, player([MINUTE_ID], { at: INTRO_ID })).id).toBe(INTRO_ID);
    expect(nextStep(INTRO_ID, player([MINUTE_ID, INTRO_ID])).id).toBe(PROLOGUE_ID);
  });

  it('nunca manda a algo que ya está hecho mientras falte algo', () => {
    const all = [...LEVEL_IDS, ...LESSON_IDS];
    for (const from of [null, INTRO_ID, ...all]) {
      for (const missing of all) {
        const done = all.filter((id) => id !== missing);
        const step = nextStep(from, player(done, { told: ['enough'] }));
        // From the missing one itself there is nowhere else to go but home.
        expect(step.id, `${from} -> ${missing}`).toBe(from === missing ? null : missing);
      }
    }
  });

  it('con los niveles hechos van las estrellas sueltas, y después las lecciones', () => {
    const one = player(LEVEL_IDS, { left: { '02-main-thread': 1 }, at: PROLOGUE_ID });
    expect(nextStep(PROLOGUE_ID, one)).toEqual({
      id: '02-main-thread',
      label: 'Te falta una estrella: La fila de main',
    });
    expect(nextStep(null, player(LEVEL_IDS, { left: { [PROLOGUE_ID]: 2 } })).label).toBe(
      'Te faltan 2 estrellas: Main y su malabar',
    );
    const all = player(LEVEL_IDS);
    expect(nextStep('02-main-thread', all).id).toBe('03-basic-communication');
    expect(nextStep(ONE_MORE_ID, all).id).toBe('03-basic-communication');
  });

  it('la estrella que falta en el nivel donde se está se ofrece en la portada, no en «Seguir»', () => {
    const last = '16-compositor-vs-main';
    const facts = player(LEVEL_IDS, { left: { [last]: 1 }, at: last });
    expect(nextStep(null, facts).id).toBe(last);
    expect(nextStep(last, facts).id).toBe('03-basic-communication');
  });

  it('quien está en las lecciones sigue con lecciones, y las cuatro que alcanzan van primero', () => {
    const fresh = player(['07-transferable-objects']);
    expect(nextStep('03-basic-communication', fresh).id).toBe('04-offloading-computation');
    expect(nextStep('07-transferable-objects', fresh).id).toBe('03-basic-communication');
    expect(nextStep(null, player([LESSON_IDS[0]], { at: LESSON_IDS[0] })).id).toBe(LESSON_IDS[1]);
  });

  it('al terminar las cuatro que alcanzan, una sola vez, dice que se puede parar', () => {
    const four = LESSON_IDS.slice(0, 4);
    expect(nextStep(four[3], player(four))).toEqual({
      id: null,
      label: 'Listo: ya podés usar un worker',
    });
    const told = player(four, { told: ['enough'], at: four[3] });
    expect(nextStep(four[3], told).id).toBe('07-transferable-objects');
    expect(nextStep(null, told).id).toBe('07-transferable-objects');
  });

  it('con todo hecho se vuelve a la portada', () => {
    const everything = player([...LEVEL_IDS, ...LESSON_IDS], { told: ['enough'] });
    for (const from of [null, ONE_MORE_ID, ...LEVEL_IDS, ...LESSON_IDS]) {
      expect(nextStep(from, everything)).toEqual({ id: null, label: 'Volver al inicio' });
    }
  });
});
