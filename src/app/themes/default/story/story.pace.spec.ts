import { createPace, readingMs } from './story.pace';

describe('story pace', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** A pace on the fake clock, and what went on so far. */
  const start = () => {
    const log: string[] = [];
    const pace = createPace(() => Date.now());
    const note = (name: string, done: Promise<void>) => void done.then(() => log.push(name));
    return { log, pace, note };
  };

  it('una frase más larga se queda más tiempo, y doce palabras entran en cinco segundos', () => {
    expect(readingMs('Volví.')).toBeLessThan(readingMs('Volví. Me tocaste cuatro veces.'));
    expect(readingMs(Array(12).fill('caja').join(' '))).toBeCloseTo(5000, -2);
  });

  it('la charla sigue sola cuando pasó el tiempo', async () => {
    const { log, pace, note } = start();
    note('leída', pace.read('Volví.'));
    await vi.advanceTimersByTimeAsync(readingMs('Volví.') - 1);
    expect(log).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(log).toEqual(['leída']);
  });

  it('en pausa no corre el tiempo, y al seguir falta lo que faltaba', async () => {
    const { log, pace, note } = start();
    note('uno', pace.wait(1000));
    await vi.advanceTimersByTimeAsync(700);
    pace.pause();
    note('dos', pace.wait(100)); // asked for while on pause: it waits too
    await vi.advanceTimersByTimeAsync(60_000);
    expect(log).toEqual([]);
    pace.resume();
    await vi.advanceTimersByTimeAsync(299);
    expect(log).toEqual(['dos']);
    await vi.advanceTimersByTimeAsync(1);
    expect(log).toEqual(['dos', 'uno']);
  });

  it('al volver de otra cosa, la frase que se estaba leyendo empieza de nuevo', async () => {
    const { log, pace, note } = start();
    note('frase', pace.read('Volví.'));
    note('espera', pace.wait(1000));
    await vi.advanceTimersByTimeAsync(900);
    pace.pause();
    pace.resume(true);
    await vi.advanceTimersByTimeAsync(100);
    expect(log).toEqual(['espera']);
    await vi.advanceTimersByTimeAsync(readingMs('Volví.') - 101);
    expect(log).toEqual(['espera']);
    await vi.advanceTimersByTimeAsync(1);
    expect(log).toEqual(['espera', 'frase']);
  });

  it('saltear una frase ya leída no apura lo que no es para leer', async () => {
    const { log, pace, note } = start();
    note('frase', pace.read('Volví. Me tocaste cuatro veces.'));
    note('espera', pace.wait(3000));
    pace.skip(); // too soon: that click was for the line before
    await vi.advanceTimersByTimeAsync(300);
    expect(log).toEqual([]);
    pace.skip();
    await vi.advanceTimersByTimeAsync(0);
    expect(log).toEqual(['frase']);
    await vi.advanceTimersByTimeAsync(2700);
    expect(log).toEqual(['frase', 'espera']);
  });

  it('la calma llega recién cuando dejan de tocar, y en pausa no corre', async () => {
    const { log, pace, note } = start();
    note('calma', pace.quiet(1000));
    for (let taps = 0; taps < 5; taps++) {
      await vi.advanceTimersByTimeAsync(900);
      pace.skip();
    }
    expect(log).toEqual([]);
    await vi.advanceTimersByTimeAsync(600);
    pace.pause();
    await vi.advanceTimersByTimeAsync(60_000);
    pace.skip(); // on pause too: it starts over when it goes on
    pace.resume();
    await vi.advanceTimersByTimeAsync(999);
    expect(log).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(log).toEqual(['calma']);
  });

  it('al parar, nada de lo que esperaba sigue', async () => {
    const { log, pace, note } = start();
    note('uno', pace.wait(500));
    pace.stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(log).toEqual([]);
    note('dos', pace.wait(10));
    await vi.advanceTimersByTimeAsync(10);
    expect(log).toEqual(['dos']);
  });
});
