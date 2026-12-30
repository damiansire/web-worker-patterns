import {
  PhotoJob,
  PhotoOrder,
  Strip,
  STRIPS,
} from '../../../../core/domain/workers/photo.worker.logic';
import { WorkerLike } from '../../../../core/domain/workers/worker-like';
import type { Scene } from '../scene/scene';
import { readingMs } from '../story.pace';
import { roundText } from '../story.taps';
import { AGAIN, LevelPlay, PlayHost } from './level.play';

const BOX = { words: ['foto'] };
/** How much main works on a photo of paper, that is all one strip. */
const PASSES = 7;

/** A level with everything around it made of paper. `during` runs while main has the box. */
function playWith(
  during: (play: LevelPlay) => void = () => undefined,
  musicCuts: PlayHost['musicCuts'] = () => null,
  screen: Partial<PlayHost> = {},
) {
  let listening = false;
  /** What the worker was asked to do. */
  const orders: unknown[] = [];
  /** The pieces that were drawn, and the cards that were stamped. */
  const drawn: number[] = [];
  const stamped: number[] = [];
  const scene = new Proxy({} as Scene, {
    get: (_, name) =>
      name === 'tray'
        ? { pass: (n: number) => stamped.push(n) }
        : (on: boolean | number) => {
            if (name === 'listen') listening = !!on;
            if (name === 'piece') drawn.push(Number(on));
            return Promise.resolve();
          },
  });
  const worker: WorkerLike = {
    onmessage: null,
    onerror: null,
    onmessageerror: null,
    postMessage: (order: unknown) => {
      orders.push(order);
      setTimeout(
        () =>
          worker.onmessage?.({
            data: { type: 'done', first: ['Acosta'], ms: 400 },
          } as MessageEvent),
        400,
      );
    },
    terminate: () => undefined,
  };
  /** The whole photo is one go; in pieces, each one is. */
  function* fix(job: PhotoJob): Iterable<Strip> {
    const n = 'strips' in job && job.strips !== STRIPS ? job.strips : 1;
    for (let i = 0; i < n; i++) {
      during(play);
      yield { from: i, rows: new Uint8ClampedArray(), passes: PASSES };
    }
  }
  const play: LevelPlay = new LevelPlay({
    scene,
    page: {
      startLamps: () => undefined,
      pause: () => undefined,
      paint: () => undefined,
      lend: () => null,
      keep: () => undefined,
    } as unknown as PlayHost['page'],
    box: () => BOX,
    fix,
    sort: () => {
      during(play);
      return ['Acosta'];
    },
    newWorker: () => worker,
    has: () => false,
    win: () => undefined,
    mood: () => undefined,
    musicCuts,
    iceBreaks: () => undefined,
    hatchOpens: () => undefined,
    cheer: () => undefined,
    sawCode: () => false,
    pointAtCode: () => undefined,
    last: null,
    leaveMark: () => undefined,
    restart: () => undefined,
    ...screen,
  });
  /** Main does a heavy job, from the box hanging over him to the ice breaking. */
  const go = async () => {
    play.hang('beach');
    const work = play.mainWorks({ ms: 0, note: 'Main está ocupado.' });
    await vi.advanceTimersByTimeAsync(1000);
    return work;
  };
  return { play, go, waits: () => listening, orders, drawn, stamped };
}

describe('LevelPlay', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('antes de la caja main contesta al toque, y esos toques no entran en la cuenta', async () => {
    const { play, go } = playWith((p) => p.touch(performance.now() - 300));
    play.touch(performance.now());
    play.touch(performance.now());
    expect(play.rounds()).toHaveLength(1);
    expect(play.rounds()[0].taps).toHaveLength(2);

    const { taps } = await go();
    expect(taps).toHaveLength(1);
    expect(play.rounds()).toHaveLength(1);
    expect(play.rounds()[0].taps).toEqual(taps);
  });

  it('mientras main tiene la caja, la ronda está limpia: lo de antes no parece de ahora', async () => {
    const seen: number[] = [];
    const { go, play } = playWith((p) => {
      const now = p.rounds().at(-1)!;
      seen.push(p.rounds().length, now.jobs.length, now.taps.length);
    });
    await go();
    play.hang('snow');
    play.touch(performance.now());
    await go();
    expect(seen).toEqual([1, 0, 0, 2, 0, 0]);
    expect(play.rounds()).toHaveLength(2);
  });

  it('terminada la ronda, lo que se toca no cambia lo que se está contando', async () => {
    const { play, go } = playWith((p) => p.touch(performance.now() - 300));
    await go();
    const told = play.rounds();
    play.touch(performance.now());
    expect(play.rounds()).toBe(told);
  });

  it('una caja chiquita no traba nada, y las barras siguen contando lo de antes', async () => {
    const { play, go } = playWith();
    await go();
    const told = play.rounds();
    let done = 0;
    void play.mainDoes(BOX, () => (done += 1));
    await vi.advanceTimersByTimeAsync(1000);
    expect(done).toBe(1);
    expect(play.iced()).toBe(false);
    expect(play.rounds()).toBe(told);
  });

  it('el trabajo de la caja está en tu página, con la cara de quien lo tiene', async () => {
    const { play, go } = playWith();
    const seen = () => play.sheets().map(({ job, by }) => `${job}: ${by}`);
    play.hang('beach');
    expect(seen()).toEqual(['beach: null']);
    await go();
    expect(seen()).toEqual(['beach: main']);
    // The one of main stays there, to be compared.
    await play.hand();
    expect(seen()).toEqual(['beach: main', 'beach: worker']);
    // Another box brings another one; that one goes straight to the worker.
    play.hang('snow');
    await play.hand();
    expect(seen()).toEqual(['snow: worker']);
  });

  it('a un worker que quedó a medias no se le saca la foto: el que viene trae la suya', async () => {
    const { play, go } = playWith();
    await go();
    await play.hand();
    const [main, his] = play.sheets();
    await play.hand();
    expect(play.sheets()).toHaveLength(2);
    expect(play.sheets()[0]).toBe(main);
    expect(play.sheets()[1].id).not.toBe(his.id);
  });

  it('la foto de otro día ya está arreglada, y un worker la trae nítida', async () => {
    const { play, orders } = playWith();
    play.keeps('beach', 'worker');
    expect(play.sheets()).toMatchObject([{ job: 'beach', by: 'worker', fixed: true }]);
    await vi.advanceTimersByTimeAsync(1000);
    // With only a few readings of it there would still be grain, more than when it was left.
    expect((orders as PhotoOrder[]).map(({ job }) => job)).toEqual([
      { picture: 'beach', strips: STRIPS, ms: expect.any(Number) },
    ]);
    // It is just to be seen: nobody is at anything, and the bars don't tell about it.
    expect(play.rounds()).toEqual([]);
  });

  it('si enseguida viene otra foto, a la de otro día no la trae nadie', async () => {
    const { play, orders } = playWith();
    play.keeps('beach', 'worker');
    play.hang('snow');
    await vi.advanceTimersByTimeAsync(1000);
    expect(orders).toEqual([]);
    expect(play.sheets()).toMatchObject([{ job: 'snow', by: null }]);
  });

  it('al jugar otra vez las fotos son otras: la que se prestó no se puede prestar de nuevo', () => {
    const [first, again] = [playWith().play, playWith().play];
    for (const play of [first, again]) play.hang('beach', { second: 'snow' });
    const ids = [...first.sheets(), ...again.sheets()].map(({ id }) => id);
    expect(new Set(ids).size).toBe(4);
  });

  it('el worker hace exactamente lo que hizo main; si esa no la hizo nadie, un rato igual', async () => {
    const { play, go, orders } = playWith();
    const work = async () => {
      await play.hand();
      void play.workerWorks(900);
      await vi.advanceTimersByTimeAsync(1000);
      return (orders.at(-1) as PhotoOrder).job;
    };
    await go();
    expect(await work()).toEqual({ picture: 'beach', passes: [PASSES] });
    play.hang('snow');
    expect(await work()).toEqual({ picture: 'snow', strips: STRIPS, ms: 900 });
  });

  it('una lista queda ordenada en tu página, la haga quien la haga', async () => {
    const { play, orders } = playWith();
    play.hang('list');
    void play.mainWorks({ ms: 0, note: 'Main está ocupado.' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(play.sheets()).toMatchObject([{ by: 'main', list: ['Acosta'] }]);
    play.hang('list');
    expect(play.sheets()).toMatchObject([{ by: null }]);
    await play.hand();
    const working = play.workerWorks(900);
    await vi.advanceTimersByTimeAsync(1000);
    expect(await working).toMatchObject({ answer: { list: ['Acosta'] } });
    expect(orders).toEqual([{ id: 1, type: 'sort', ms: 900 }]);
    expect(play.sheets()).toMatchObject([{ by: 'worker', list: ['Acosta'] }]);
  });

  it('con el worker, un toque cuenta desde que la caja va para él', async () => {
    const { play, go } = playWith();
    await go();
    const handed = play.hand();
    play.touch(performance.now());
    await handed;
    await vi.advanceTimersByTimeAsync(700);
    const working = play.workerWorks(100);
    play.touch(performance.now());
    await vi.advanceTimersByTimeAsync(1000);
    const work = await working;
    expect('taps' in work && work.taps).toHaveLength(2);
    const { start, taps } = play.rounds().at(-1)!;
    expect(play.rounds()).toHaveLength(2);
    expect(start).toBeLessThan(taps[0].at); // it fits in the bars
  });

  describe('la caja en pedazos', () => {
    const PIECES = { ms: 400, pieces: 4, meanwhile: '¡Tocá!' };
    /** Without the odd millisecond of a timer. */
    const rounded = (ms: number) => Math.round(ms / 10) * 10;
    /** Touches `at` the start of these pieces, and pauses `rest` ms after one of them. */
    async function slice(at: number[], rest?: { after: number; ms: number }) {
      let blocked = 0;
      const now = performance.now.bind(performance);
      vi.spyOn(performance, 'now').mockImplementation(() => now() + blocked);
      let i = 0;
      const level = playWith((play) => {
        i += 1;
        const started = performance.now();
        blocked += 100;
        // The browser had it waiting: it comes in as soon as the piece ends.
        if (at.includes(i)) setTimeout(() => play.touch(started));
        if (rest?.after === i) {
          setTimeout(() => play.pause());
          setTimeout(() => play.resume(), rest.ms);
        }
      });
      level.play.lay('beach');
      const working = level.play.mainWorksInPieces(PIECES);
      await vi.advanceTimersByTimeAsync(2000 + (rest?.ms ?? 0));
      const work = await working;
      return { ...level, work };
    }
    afterEach(() => vi.restoreAllMocks());

    it('atiende los toques entre uno y otro: esperan un pedazo, no la caja entera', async () => {
      const { work, play, stamped, drawn } = await slice([1, 3]);
      expect(drawn).toEqual([1, 2, 3, 4]);
      expect(stamped).toEqual([1, 2]);
      expect(work).toMatchObject({ pieces: 4, longest: 100 });
      expect(work.waits.map(rounded)).toEqual([100, 100]);
      expect(play.iced()).toBe(false);
      const [round] = play.rounds();
      expect(round).toMatchObject({ pieces: 4, jobs: { length: 4 }, taps: { length: 2 } });
    });

    it('el que llega en el último pedazo también se atiende; después, la ronda se cierra', async () => {
      const { work, play } = await slice([4]);
      expect(work.waits.map(rounded)).toEqual([100]);
      const told = play.rounds();
      play.touch(performance.now());
      expect(play.rounds()).toBe(told);
    });

    it('una pausa en el medio no se cuenta: ni como espera ni como lo que costó parar', async () => {
      const { work } = await slice([1, 3], { after: 2, ms: 30_000 });
      expect(work.waits.map(rounded)).toEqual([100, 100]);
      expect(work.stops).toBeLessThan(100);
      expect(work.longest).toBe(100);
    });
  });

  it('el aro dice cuánto va a faltar main, y se va con el hielo', async () => {
    const seen: (number | null)[] = [];
    const { play, go } = playWith((p) => seen.push(p.ring()));
    const stuck = async (job: { ms: number; silent?: boolean }) => {
      void play.mainWorks({ ...job, note: 'Main está ocupado.', job: 'snow' });
      await vi.advanceTimersByTimeAsync(1000);
      expect(play.ring()).toBeNull();
    };
    await go();
    await stuck({ ms: 1600 });
    await stuck({ ms: 2200, silent: true });
    expect(seen).toEqual([0, 1600, null]);
  });

  it('la música se cortó si quien la toca lo contó, y sin sonido nadie dice nada', async () => {
    /** The cuts there were before the box, and the ones there are after it. */
    const music = async (before: number | null, after: number | null) => {
      let cuts = before;
      const { go } = playWith(
        () => (cuts = after),
        () => cuts,
      );
      return (await go()).music;
    };
    expect(await music(2, 3)).toBe('cut');
    expect(await music(2, 2)).toBe('whole');
    expect(await music(null, null)).toBeNull();
    // Turned on or off meanwhile: they didn't hear the whole of it.
    expect(await music(null, 1)).toBeNull();
    expect(await music(1, null)).toBeNull();
  });

  it('una estrella que quedó atrás no encierra a nadie: se puede seguir sin ella', () => {
    const { play } = playWith();
    void play.ask({ ...AGAIN, star: true });
    expect(play.optional()).toBe(true);
    void play.ask(AGAIN); // here there is no star: the level still needs this
    expect(play.optional()).toBe(false);
    void play.goodbye('Listo.');
    expect(play.optional()).toBe(false); // the way on is already there
  });

  it('main te espera cuando pregunta y mientras el worker trabaja; después de la última línea, no', async () => {
    const { play, waits } = playWith();
    play.show('main', '¿Quién la hace?');
    void play.ask(AGAIN);
    expect(waits()).toBe(true);
    play.choose(AGAIN.id);
    await vi.advanceTimersByTimeAsync(0);
    expect(waits()).toBe(false);

    play.show('worker', 'Probemos de nuevo.');
    void play.ask(AGAIN);
    expect(waits()).toBe(false);
    play.choose(AGAIN.id);

    play.hang('beach');
    await play.hand();
    const working = play.workerWorks(100);
    expect(waits()).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    await working;
    expect(waits()).toBe(false);

    void play.goodbye('Listo.');
    expect(waits()).toBe(false);
  });

  describe('la última línea', () => {
    const LAST = 'Listo. Lo pesado, a un worker, y yo te atiendo.';
    const CODE = '¿Querés ver cómo se corta? Tocá «Código».';
    const endWith = (screen: Partial<PlayHost> = {}, before?: (play: LevelPlay) => void) => {
      const pointAtCode = vi.fn();
      // To play again is another go: this one is over.
      const restart = vi.fn((): void => play.end());
      const { play } = playWith(undefined, undefined, { pointAtCode, restart, ...screen });
      before?.(play);
      void play.goodbye(LAST, 'Otra vez', CODE);
      return { play, pointAtCode, restart };
    };

    it('deja seguir desde la primera palabra; dónde está el código se dice después de leerla', async () => {
      const { play, pointAtCode } = endWith();
      expect(play.told()).toBe(true);
      expect(play.choices()).toMatchObject([{ id: AGAIN.id }]);
      expect(play.line()?.text).toBe(LAST);
      expect(pointAtCode).not.toHaveBeenCalled();

      const buttons = play.choices();
      await vi.advanceTimersByTimeAsync(readingMs(LAST));
      expect(play.line()?.text).toBe(CODE);
      expect(play.before()?.text).toBe(LAST);
      // And there it stays, with the very same buttons.
      await vi.advanceTimersByTimeAsync(60_000);
      expect(play.line()?.text).toBe(CODE);
      expect(pointAtCode).toHaveBeenCalledOnce();
      expect(play.reading()).toBe(false);
      expect(play.choices()).toBe(buttons);
    });

    it('quien venía tocando el globo no abre el código sin querer: contesta cuando para', async () => {
      const { play, pointAtCode } = endWith();
      // One touch a second, on the same spot.
      for (let taps = 0; taps < 8; taps++) {
        await vi.advanceTimersByTimeAsync(1000);
        expect(play.reading(), 'the touch is still for the bubble').toBe(true);
        play.skip();
      }
      expect(play.line()?.text).toBe(CODE);
      expect(pointAtCode).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1500);
      expect(play.reading()).toBe(false);
      expect(pointAtCode).toHaveBeenCalledOnce();
    });

    it('la fiesta empieza con los botones ya puestos, y no alcanza a quien ya se fue', async () => {
      const cheer = vi.fn();
      const win = (level: LevelPlay) => level.stamp(['Lo pesado,', 'a un worker'], true);
      const { play } = endWith({ cheer }, win);
      expect(play.choices()).toHaveLength(1);
      expect(cheer).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(100);
      expect(cheer).toHaveBeenCalledOnce();

      endWith({ cheer }, win).play.choose(AGAIN.id);
      await vi.advanceTimersByTimeAsync(100);
      expect(cheer).toHaveBeenCalledOnce();
    });

    it('con un sello cayendo al lado, hay tiempo de leer los dos', async () => {
      const { play, pointAtCode } = endWith({}, (level) =>
        level.stamp(['Lo pesado,', 'a un worker'], true),
      );
      await vi.advanceTimersByTimeAsync(readingMs(LAST) + 100);
      expect(play.line()?.text).toBe(LAST);
      expect(pointAtCode).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(5 * 330);
      expect(play.line()?.text).toBe(CODE);
    });

    it('quien ya leyó la adelanta con un toque, como a las demás', async () => {
      const { play } = endWith();
      await vi.advanceTimersByTimeAsync(400);
      play.skip();
      await vi.advanceTimersByTimeAsync(0);
      expect(play.line()?.text).toBe(CODE);
    });

    it('a quien ya abrió el código no se le dice dónde está', async () => {
      const { play, pointAtCode } = endWith({ sawCode: () => true });
      await vi.advanceTimersByTimeAsync(60_000);
      expect(play.line()?.text).toBe(LAST);
      expect(pointAtCode).not.toHaveBeenCalled();
    });

    it('ni se le señala a quien lo abre mientras main lo dice', async () => {
      let saw = false;
      const { play, pointAtCode } = endWith({ sawCode: () => saw });
      await vi.advanceTimersByTimeAsync(readingMs(LAST) + 500);
      saw = true;
      await vi.advanceTimersByTimeAsync(60_000);
      expect(play.line()?.text).toBe(CODE);
      expect(pointAtCode).not.toHaveBeenCalled();
    });

    it('quien toca «Otra vez» antes de eso no lo espera', async () => {
      const { play, pointAtCode, restart } = endWith();
      play.choose(AGAIN.id);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(restart).toHaveBeenCalledOnce();
      expect(pointAtCode).not.toHaveBeenCalled();
    });
  });

  it('los dos relojes y la caja que cae en el medio son la misma ronda', async () => {
    const { play } = playWith();
    play.touch(performance.now());
    play.startClocks();
    play.tick('worker', performance.now() + 1);
    void play.mainWorks({ ms: 0, note: 'Main está ocupado.', job: 'beach' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(play.rounds()).toHaveLength(1);
    expect(play.rounds()[0].jobs).toHaveLength(1);
    expect(play.rounds()[0].ticks?.worker).toHaveLength(1);
  });

  describe('una pausa con los dos relojes andando', () => {
    const pauseFor = async (play: LevelPlay, ms: number) => {
      play.pause();
      await vi.advanceTimersByTimeAsync(ms);
      play.resume();
    };

    it('no existe para la ronda: ni entre los tics, ni en la caja que cae después', async () => {
      const { play, go } = playWith();
      const start = performance.now();
      play.startClocks();
      play.tick('main', start + 500);
      await vi.advanceTimersByTimeAsync(700);
      await pauseFor(play, 30_000);
      play.tick('main', performance.now() + 500);
      const { from, to } = await go();
      const [round] = play.rounds();
      expect(round.ticks?.main.map((at) => Math.round(at - start))).toEqual([500, 1200]);
      expect(from - start).toBeLessThan(2000);
      expect(round.jobs).toEqual([{ lane: 'main', from, to }]);
      expect(roundText(round)).toBe('Los dos a la par');
    });

    it('si un worker está a mitad de la caja, a él no lo para: no se dice cuánto paró un reloj', async () => {
      const { play } = playWith();
      play.hang('beach');
      play.startClocks();
      const start = performance.now();
      await play.hand('other');
      const working = play.workerWorks(400, 'other');
      await vi.advanceTimersByTimeAsync(100);
      await pauseFor(play, 5000);
      play.tick('main', performance.now() + 500);
      await vi.advanceTimersByTimeAsync(10);
      await working;
      const [round] = play.rounds();
      // What he took is still what he took, and the hole in the clocks is there, with its reason.
      expect(round.jobs.map(({ from, to }) => Math.round(to! - from))).toEqual([400]);
      expect(Math.round(round.ticks!.main[0] - start)).toBe(5600);
      expect(play.silence()).toBeNull();
      expect(roundText(round)).toBe('Hubo una pausa');
    });
  });
});
