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
    expect(secs(1840)).toBe('1,8 s');
    expect(secs(2004)).toBe('2 s');
    expect(waitText(12)).toBe('al toque');
    expect(waitText(430)).toBe('0,4 s');
    expect(times(1)).toBe('una vez');
    expect(times(4)).toBe('4 veces');
  });

  it('cada toque es un renglón tan largo como lo que esperó: el primero, el que más', () => {
    const { rows, more } = tapRows(blocked.taps, 2000);
    expect(rows.map((r) => r.n)).toEqual([1, 2, 3, 4]);
    expect(rows.map((r) => r.text)).toEqual(['1,5 s', '1 s', '0,6 s', '0,2 s']);
    expect(rows[0].share).toBeCloseTo(0.755);
    expect([...rows].sort((a, b) => b.share - a.share)).toEqual(rows);
    expect(more).toBe(0);
  });

  it('si no entran todos los renglones, dice cuántos quedaron afuera', () => {
    const many = Array.from({ length: 9 }, (_, i) => tap(i * 100, 2000));
    const { rows, more } = tapRows(many, 2000, 5);
    expect(rows).toHaveLength(5);
    expect(more).toBe(4);
  });

  it('las barras de las dos vueltas van en la misma escala', () => {
    const span = spanOf([blocked, free]);
    const [main, worker] = lanesOf(blocked, span);
    expect(main.jobs).toHaveLength(1);
    expect(main.jobs[0]).toMatchObject({ left: 0, text: '2 s' });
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
    const [, { jobs }] = lanesOf(slow, spanOf([slow, null]));
    expect(jobs[0].left + jobs[0].width).toBeLessThanOrEqual(100);
    expect(spanOf([null])).toBe(3000);
  });

  it('cada vuelta se resume en una frase que sale de lo medido', () => {
    expect(busyMs(blocked)).toBe(2000);
    expect(roundText(blocked)).toBe('2 s sin contestarte');
    expect(roundText(free)).toBe('Te contestó siempre');
    expect(roundText({ ...free, taps: [] })).toBe('Main estuvo libre');
  });

  it('el worker sólo dice que tardó lo mismo si tardó lo mismo', () => {
    expect(comparedToMain(2100, 2000)).toBe('Tardé lo mismo que main.');
    expect(comparedToMain(1700, 2000)).toBe('Tardé lo mismo que main.');
    expect(comparedToMain(3100, 2000)).toBe('Tardé un poco más que main.');
    expect(comparedToMain(1200, 2000)).toBe('Tardé un poco menos que main.');
  });
});
