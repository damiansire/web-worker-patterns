import {
  busyMs,
  comparedToMain,
  lanesOf,
  Round,
  roundText,
  secs,
  spanOf,
  Tap,
  tappedAt,
  tapRows,
  times,
  tookText,
  waitOf,
  waitText,
} from './story.taps';

const tap = (at: number, handled: number): Tap => ({ at, handled, spot: { x: 1, y: 2 } });

/** Main had the box from 100 to 2100 and got to four touches when he let go of it. */
const blocked: Round = {
  start: 100,
  jobs: [{ lane: 'main', from: 100, to: 2100 }],
  taps: [tap(600, 2110), tap(1100, 2112), tap(1500, 2113), tap(1900, 2114)],
};
const free: Round = {
  start: 5000,
  jobs: [{ lane: 'worker', from: 5000, to: 7100 }],
  taps: [tap(5500, 5504), tap(6200, 6203)],
};

describe('story taps', () => {
  it('la hora de un toque es la del dedo, no la de cuando main lo atiende', () => {
    expect(tappedAt(1200, 3000)).toBe(1200);
    expect(waitOf(tap(1200, 3000))).toBe(1800);
  });

  it('si el navegador da la hora en otro reloj, no se inventa una espera', () => {
    expect(tappedAt(1_766_000_000_000, 3000)).toBe(3000); // the date, not the page's clock
    expect(tappedAt(0, 90_000)).toBe(90_000);
    expect(tappedAt(NaN, 3000)).toBe(3000);
  });

  it('los tiempos van en segundos y con coma', () => {
    expect(secs(1840)).toBe('1,8\xa0s');
    expect(secs(2004)).toBe('2\xa0s');
    expect(tookText(430)).toBe('0,4\xa0s');
    expect(tookText(12)).toBe('menos de 0,1\xa0s');
    expect(times(1)).toBe('una vez');
    expect(times(4)).toBe('4 veces');
  });

  it('cada toque es un renglón tan largo como lo que esperó: el primero, el que más', () => {
    const { rows, more } = tapRows(blocked, 2000);
    expect(rows.map((r) => r.n)).toEqual([1, 2, 3, 4]);
    expect(rows.map((r) => r.text)).toEqual(['1,5\xa0s', '1\xa0s', '0,6\xa0s', '0,2\xa0s']);
    expect(rows[0].share).toBeCloseTo(0.755);
    expect([...rows].sort((a, b) => b.share - a.share)).toEqual(rows);
    expect(more).toBe(0);
  });

  it('con main libre un toque sale "al toque"; con main ocupado, esperó aunque sea un poco', () => {
    expect(tapRows(free, 2000).rows.map((r) => r.text)).toEqual(['al toque', 'al toque']);
    const last = { ...blocked, taps: [tap(2060, 2110)] };
    expect(tapRows(last, 2000).rows[0].text).toBe('menos de 0,1\xa0s');
  });

  it('si no entran todos los renglones, dice cuántos quedaron afuera', () => {
    const many = (length: number): Round => ({
      ...blocked,
      taps: Array.from({ length }, (_, i) => tap(i * 100, 2000)),
    });
    const { rows, more } = tapRows(many(9), 2000, 5);
    expect(rows).toHaveLength(4); // and the fifth line says "y 5 más"
    expect(more).toBe(5);
    expect(tapRows(many(5), 2000, 5)).toMatchObject({ more: 0, rows: { length: 5 } });
  });

  it('un trabajo cortito también llevó algo: nunca dice "0 s"', () => {
    const tiny: Round = { start: 0, jobs: [{ lane: 'worker', from: 10, to: 14 }], taps: [] };
    const [, { jobs }] = lanesOf(tiny, spanOf([tiny]));
    expect(jobs[0]).toMatchObject({ text: 'menos de 0,1\xa0s', textOut: true });
  });

  it('el tiempo de la caja no pisa los toques: si hay alguno al final, va afuera', () => {
    const outWithTapAt = (at: number) => {
      const jobs = [{ lane: 'main', from: 150, to: 2350 }] as const;
      const [main] = lanesOf({ start: 0, jobs, taps: [tap(at, 2350)] }, 3000);
      return main.jobs[0].textOut;
    };
    expect(outWithTapAt(400)).toBe(false);
    expect(outWithTapAt(2000)).toBe(true);
  });

  it('con los relojes, el tiempo de la caja no pisa los tics: o entra adentro o no va', () => {
    const textWithTapAt = (at: number) => {
      const jobs = [{ lane: 'main', from: 2100, to: 4300 }] as const;
      const ticks = { main: [500, 1000, 1500, 2000, 4300, 4500, 5000, 5500], worker: [] };
      return lanesOf({ start: 0, jobs, taps: [tap(at, 4310)], ticks }, 5700)[0].jobs[0];
    };
    expect(textWithTapAt(2300)).toMatchObject({ text: '2,2\xa0s', textOut: false });
    expect(textWithTapAt(3600).text).toBe('');
  });

  it('las barras de las dos vueltas van en la misma escala', () => {
    const span = spanOf([blocked, free]);
    const [main, worker] = lanesOf(blocked, span);
    expect(main.jobs).toHaveLength(1);
    expect(main.jobs[0]).toMatchObject({ left: 0, text: '2\xa0s' });
    expect(main.taps.map((t) => t.n)).toEqual([1, 2, 3, 4]);
    expect(worker).toMatchObject({ jobs: [], taps: [] });

    const [mainFree, workerBusy] = lanesOf(free, span);
    expect(mainFree.jobs).toEqual([]);
    expect(mainFree.taps).toHaveLength(2);
    // The worker took 2,1 s and main 2 s: his bar has to be a little longer.
    expect(workerBusy.jobs[0].width).toBeGreaterThan(main.jobs[0].width);
  });

  it('todo entra en las barras, aunque el trabajo sea más largo que lo previsto', () => {
    const slow: Round = { start: 0, jobs: [{ lane: 'worker', from: 10, to: 9000 }], taps: [] };
    const [, { jobs }] = lanesOf(slow, spanOf([slow]));
    expect(jobs[0].left + jobs[0].width).toBeLessThanOrEqual(100);
    expect(spanOf([])).toBe(3400);
  });

  it('la barra de lo que todavía no terminó crece con la hora, y no dice cuánto tardó', () => {
    const going: Round = { start: 0, jobs: [{ lane: 'worker', from: 0, to: null }], taps: [] };
    const widthAt = (now: number) => lanesOf(going, spanOf([going], now), now)[1].jobs[0];
    expect(widthAt(1500).width).toBeGreaterThan(widthAt(600).width);
    expect(widthAt(1500).text).toBe('');
    expect(widthAt(8000).width).toBeLessThanOrEqual(100);
    expect(busyMs(going)).toBe(0);
  });

  it('los tics de cada reloj van en su barra, y se resume lo que main dejó de marcar', () => {
    const round: Round = {
      start: 0,
      jobs: [{ lane: 'main', from: 1200, to: 3400 }],
      taps: [],
      ticks: { main: [500, 1000, 3410], worker: [500, 1000, 1500, 2000, 2500, 3000, 3500, 4000] },
    };
    const [main, worker] = lanesOf(round, spanOf([round]));
    expect(main.ticks).toHaveLength(3);
    expect(worker.ticks).toHaveLength(8);
    expect(Math.max(...worker.ticks)).toBeLessThan(100);
    expect(roundText(round)).toBe('2,2\xa0s sin un tic');
    expect(roundText({ ...round, jobs: [] })).toBe('Los dos a la par');
  });

  it('cada vuelta se resume en una frase que sale de lo medido', () => {
    expect(busyMs(blocked)).toBe(2000);
    expect(roundText(blocked)).toBe('2\xa0s sin contestarte');
    expect(roundText(free)).toBe('Te contestó siempre');
    expect(roundText({ ...free, taps: [] })).toBe('Main estuvo libre');
  });

  it('donde no entra la frase, de la vuelta de antes queda cuánto esperaste, si esperaste', () => {
    expect(waitText(blocked)).toBe('2\xa0s');
    expect(waitText(free)).toBe('');
  });

  it('una caja chiquita en main también se cuenta, y no dice que te dejó esperando', () => {
    const tiny: Round = { start: 0, jobs: [{ lane: 'main', from: 150, to: 150.2 }], taps: [] };
    expect(roundText(tiny)).toBe('Ocupado un instante');
    expect(lanesOf(tiny, spanOf([tiny]))[0].jobs[0].text).toBe('menos de 0,1\xa0s');
    expect(tapRows({ ...tiny, taps: [tap(20, 21)] }, 2000).rows[0].text).toBe('al toque');
  });

  it('el worker sólo dice que tardó lo mismo si tardó lo mismo', () => {
    expect(comparedToMain(2100, 2000)).toBe('Tardé lo mismo que main.');
    expect(comparedToMain(1900, 2000)).toBe('Tardé lo mismo que main.');
    expect(comparedToMain(2600, 2200)).toBe('Tardé un poco más que main.');
    expect(comparedToMain(3100, 2000)).toBe('Tardé un poco más que main.');
    expect(comparedToMain(1200, 2000)).toBe('Tardé un poco menos que main.');
    expect(comparedToMain(600, 2200)).toBe('Tardé menos que main.');
    expect(comparedToMain(5000, 2200)).toBe('Tardé más que main.');
  });
});
