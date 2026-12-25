import {
  comparedToMain,
  lanesOf,
  longestMs,
  Round,
  roundText,
  secs,
  silentMs,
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
    const [, { took }] = lanesOf(tiny, spanOf([tiny]));
    expect(took).toMatchObject({ text: 'menos de 0,1\xa0s', out: true });
  });

  it('el tiempo de la caja no pisa los toques: si hay alguno al final, va afuera', () => {
    const outWithTapAt = (at: number) => {
      const jobs = [{ lane: 'main', from: 150, to: 2350 }] as const;
      const [main] = lanesOf({ start: 0, jobs, taps: [tap(at, 2350)] }, 3000);
      return main.took?.out;
    };
    expect(outWithTapAt(400)).toBe(false);
    expect(outWithTapAt(2000)).toBe(true);
  });

  it('con los relojes, el tiempo de la caja no pisa los tics: o entra adentro o no va', () => {
    const tookWithTapAt = (at: number) => {
      const jobs = [{ lane: 'main', from: 2100, to: 4300 }] as const;
      const ticks = { main: [500, 1000, 1500, 2000, 4300, 4500, 5000, 5500], worker: [] };
      return lanesOf({ start: 0, jobs, taps: [tap(at, 4310)], ticks }, 5700)[0].took;
    };
    expect(tookWithTapAt(2300)).toMatchObject({ text: '2,2\xa0s', out: false });
    expect(tookWithTapAt(3600)).toBe(null);
  });

  it('las barras de las dos vueltas van en la misma escala', () => {
    const span = spanOf([blocked, free]);
    const [main, worker] = lanesOf(blocked, span);
    expect(main.jobs).toHaveLength(1);
    expect(main.took).toMatchObject({ left: 0, text: '2\xa0s' });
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

  it('en pedazos tarda más, y tocando hasta el final igual queda lugar para el tiempo', () => {
    const jobs = Array.from({ length: 100 }, (_, i) => ({
      lane: 'main' as const,
      from: 100 + i * 27,
      to: 122 + i * 27,
    }));
    const round: Round = { start: 0, pieces: 100, jobs, taps: [tap(2700, 2710)] };
    const { took } = lanesOf(round, spanOf([blocked, round]))[0];
    expect(took).toMatchObject({ text: '2,7\xa0s', out: true });
    expect(took!.left + took!.width).toBeLessThan(75);
  });

  it('la barra de lo que todavía no terminó crece con la hora, y no dice cuánto tardó', () => {
    const going: Round = { start: 0, jobs: [{ lane: 'worker', from: 0, to: null }], taps: [] };
    const laneAt = (now: number) => lanesOf(going, spanOf([going], now), now)[1];
    expect(laneAt(1500).jobs[0].width).toBeGreaterThan(laneAt(600).jobs[0].width);
    expect(laneAt(1500).took).toBe(null);
    expect(laneAt(8000).jobs[0].width).toBeLessThanOrEqual(100);
    expect(longestMs(going)).toBe(0);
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

  describe('con los dos relojes, y la caja en manos de cualquiera', () => {
    const beats = (...at: number[]) => at.map((s) => s * 1000);
    const EIGHT = beats(0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4);
    const go = (lane: 'main' | 'worker' | 'other', main: number[], worker: number[]): Round => ({
      start: 0,
      jobs: [{ lane, from: 1200, to: 3400 }],
      taps: [],
      ticks: { main, worker },
    });

    it('si la tiene el worker, el que se calla es su reloj', () => {
      const round = go('worker', EIGHT, beats(0.5, 1, 3.401, 3.5, 4, 4.5, 5, 5.5));
      expect(silentMs(round)).toBe(2200);
      expect(roundText(round)).toBe('2,2\xa0s sin un tic');
      expect(waitText(round)).toBe('2,2\xa0s');
      expect(lanesOf(round, spanOf([round]))).toHaveLength(2);
    });

    it('si la tiene otro worker, no se calla ninguno, y él tiene su propia barra', () => {
      const round = go('other', EIGHT, EIGHT);
      expect(silentMs(round)).toBe(0);
      expect(roundText(round)).toBe('Los dos a la par');
      expect(waitText(round)).toBe('');
      const lanes = lanesOf(round, spanOf([round]));
      expect(lanes.map((lane) => [lane.lane, lane.jobs.length, lane.ticks.length])).toEqual([
        ['main', 0, 8],
        ['worker', 0, 8],
        ['other', 1, 0],
      ]);
    });

    it('un reloj que ya prendió todas sus luces no está callado: terminó', () => {
      const late = {
        ...go('other', EIGHT, EIGHT),
        jobs: [{ lane: 'other' as const, from: 3100, to: 5300 }],
      };
      expect(silentMs(late)).toBe(0);
    });

    it('con una pausa mientras un worker la tenía, no se dice cuánto paró ninguno', () => {
      const round = { ...go('other', beats(0.5, 1, 1.5, 6), beats(0.5, 1, 1.5, 6)), spoiled: true };
      expect(silentMs(round)).toBeGreaterThan(1000);
      expect(roundText(round)).toBe('Hubo una pausa');
      expect(waitText(round)).toBe('');
    });
  });

  it('cada vuelta se resume en una frase que sale de lo medido', () => {
    expect(longestMs(blocked)).toBe(2000);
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
    expect(lanesOf(tiny, spanOf([tiny]))[0].took?.text).toBe('menos de 0,1\xa0s');
    expect(tapRows({ ...tiny, taps: [tap(20, 21)] }, 2000).rows[0].text).toBe('al toque');
  });

  describe('con la caja en pedazos', () => {
    /** Four pieces of half a second, with a moment to look in between. */
    const cut = (done = 4, taps: Tap[] = []): Round => ({
      start: 0,
      pieces: 4,
      jobs: Array.from({ length: done }, (_, i) => ({
        lane: 'main' as const,
        from: 100 + i * 510,
        to: 600 + i * 510,
      })),
      taps,
    });

    it('lo que cuenta es lo más que estuvo sin mirar: un pedazo, no la suma', () => {
      expect(longestMs(cut())).toBe(500);
      expect(roundText(cut())).toBe('0,5\xa0s sin contestarte');
      expect(waitText(cut())).toBe('0,5\xa0s');
      const fine = { ...cut(), jobs: cut().jobs.map((j) => ({ ...j, to: j.from + 22 })) };
      expect(roundText({ ...fine, taps: [tap(200, 204)] })).toBe('Te contestó seguido');
      expect(roundText(fine)).toBe('Main estuvo atento'); // nobody touched: there was no answer
      expect(waitText(fine)).toBe('');
    });

    it('la barra dice cuánto llevó todo, con lo que costó parar, y recién al final', () => {
      const lane = (round: Round) => lanesOf(round, spanOf([round]))[0];
      expect(lane(cut(3)).jobs).toHaveLength(3);
      expect(lane(cut(3)).took).toBe(null);
      expect(lane(cut()).took).toMatchObject({ text: '2\xa0s' });
      expect(lane(cut()).took!.width).toBeGreaterThan(4 * lane(cut()).jobs[0].width);
    });

    it('los que más esperaron no son los primeros: quedan a la vista igual, y en su orden', () => {
      const waits = [40, 480, 20, 90, 300, 10, 410];
      const taps = waits.map((ms, i) => tap(i * 250, i * 250 + ms));
      const { rows, more } = tapRows(cut(4, taps), 600, 5);
      expect(rows.map((r) => r.n)).toEqual([2, 4, 5, 7]);
      expect(rows[1].text).toBe('menos de 0,1\xa0s'); // he was busy: it did wait
      expect(more).toBe(3);
    });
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
