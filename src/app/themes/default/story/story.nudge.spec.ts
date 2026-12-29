import { signal } from '@angular/core';
import {
  BOX_NUDGES,
  createCalls,
  DOOR_NUDGES,
  INTRO_NUDGES,
  NUDGE_MS,
  Nudges,
  THERE_IS_ANOTHER_GO,
  THINK_IT_OVER,
  THINK_OF_THE_BOX,
  THINKING_MS,
  TRAVEL_NUDGES,
  wayToCall,
} from './story.nudge';

const ALL: readonly Nudges[] = [
  ...Object.values(BOX_NUDGES),
  ...Object.values(INTRO_NUDGES),
  DOOR_NUDGES,
  TRAVEL_NUDGES,
];

/** Over something to think about. */
const THINKING = [THINK_IT_OVER, THERE_IS_ANOTHER_GO, THINK_OF_THE_BOX];

describe('lo que dice main si tardás', () => {
  it('entra de una mirada, y no apura', () => {
    for (const text of [...ALL.flat(), ...THINKING]) {
      expect(text.split(' ').length, text).toBeLessThanOrEqual(12);
      // Two lines of a phone, with thirty letters in each.
      expect(text.length, text).toBeLessThanOrEqual(56);
      expect(text, text).toMatch(/^[A-ZÁÉÍÓÚÑ¡¿].*[.!?]$/);
      expect(text, text).not.toMatch(/apurate|rápido|todavía|vamos|esperando/i);
      expect(text, text).not.toContain(String.fromCharCode(0x2014));
    }
  });

  it('la segunda vez dice que puede esperar', () => {
    for (const [, waits] of ALL)
      expect(waits).toMatch(/^(Cuando quieras|Sin apuro|Tranqui|Aguanta)/);
  });

  it('al que piensa lo deja pensar mucho más', () => {
    expect(THINKING_MS).toHaveLength(1);
    expect(THINKING_MS[0]).toBeGreaterThan(NUDGE_MS[0] * 1.5);
    // And he doesn't knock on the glass.
    for (const text of THINKING) expect(wayToCall(text, 0)).toBe('jump');
  });

  it('golpea el vidrio cuando te llama, y juega cuando dice que puede esperar', () => {
    for (const nudges of ALL) expect(nudges.map(wayToCall)).toEqual(['knock', 'play']);
  });

  it('es un chiste distinto cada vez', () => {
    const said = ALL.flat();
    expect(new Set(said).size).toBe(said.length);
  });
});

describe('cuándo te llama', () => {
  const [FIRST, THEN] = NUDGE_MS;
  const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  /** A bubble with a question, and somebody who calls over it. */
  const ask = (can = () => true) => {
    const line = signal<string | null>('¿Me das la caja?');
    const before = signal<string | null>('Hola.');
    const said: string[] = [];
    const calls = createCalls({
      line,
      before,
      call: (text, n) => {
        said.push(`${n} ${text}`);
        before.set(line());
        line.set(text);
      },
      can,
    });
    calls.start(['Toc, toc.', 'Sin apuro.']);
    return { line, before, said, calls };
  };
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('después de un buen rato, dos veces, y nunca una tercera', async () => {
    const { said } = ask();
    expect(FIRST).toBeGreaterThanOrEqual(15_000);
    await pass(FIRST - 1);
    expect(said).toEqual([]);
    await pass(1);
    expect(said).toEqual(['0 Toc, toc.']);
    await pass(THEN);
    expect(said).toHaveLength(1);
    await pass(10_000);
    expect(said).toEqual(['0 Toc, toc.', '1 Sin apuro.']);
    await pass(60 * 60_000);
    expect(said).toHaveLength(2);
  });

  it('después de leerla vuelve lo que te había pedido, tal como estaba', async () => {
    const { line, before } = ask();
    await pass(FIRST);
    expect([before(), line()]).toEqual(['¿Me das la caja?', 'Toc, toc.']);
    await pass(5000);
    expect([before(), line()]).toEqual(['Hola.', '¿Me das la caja?']);
  });

  it('si hacés algo, cuenta de nuevo, y lo que te pedía vuelve ahí mismo', async () => {
    const { line, said, calls } = ask();
    for (let i = 0; i < 5; i++) {
      await pass(FIRST - 1000);
      calls.stir();
    }
    expect(said).toEqual([]);
    await pass(FIRST);
    expect(line()).toBe('Toc, toc.');
    calls.stir();
    expect(line()).toBe('¿Me das la caja?');
  });

  it('al contestar se calla en el acto', async () => {
    const { line, before, said, calls } = ask();
    await pass(FIRST);
    calls.stop();
    expect([before(), line()]).toEqual(['Hola.', '¿Me das la caja?']);
    calls.stir();
    await pass(10 * 60_000);
    expect(said).toHaveLength(1);
  });

  it('en pausa, con la pestaña tapada o si está con otra cosa, no llama a nadie', async () => {
    const paused = ask();
    paused.calls.pause();
    await pass(10 * 60_000);
    expect(paused.said).toEqual([]);
    paused.calls.resume();
    await pass(FIRST);
    expect(paused.said).toHaveLength(1);

    let free = false;
    const busy = ask(() => free);
    await pass(10 * 60_000);
    expect(busy.said).toEqual([]);
    free = true;
    await pass(FIRST);
    expect(busy.said).toHaveLength(1);

    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const away = ask();
    await pass(10 * 60_000);
    expect(away.said).toEqual([]);
    hidden.mockReturnValue(false);
    await pass(FIRST);
    expect(away.said).toHaveLength(1);
  });
});
