import { WorkerLike } from '../../../../core/domain/workers/worker-like';
import type { Scene } from '../scene/scene';
import { AGAIN, LevelPlay, PlayHost } from './level.play';

const BOX = { words: ['contar'] };

/** A level with everything around it made of paper. `during` runs while main has the box. */
function playWith(
  during: (play: LevelPlay) => void = () => undefined,
  musicCuts: PlayHost['musicCuts'] = () => null,
) {
  let listening = false;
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
    postMessage: () =>
      setTimeout(
        () => worker.onmessage?.({ data: { type: 'result', count: 25 } } as MessageEvent),
        400,
      ),
    terminate: () => undefined,
  };
  const play: LevelPlay = new LevelPlay({
    scene,
    page: { startLamps: () => undefined, pause: () => undefined } as unknown as PlayHost['page'],
    work: () => {
      during(play);
      return { limit: 100, count: 25 };
    },
    newWorker: () => worker,
    has: () => false,
    win: () => undefined,
    mood: () => undefined,
    musicCuts,
    iceBreaks: () => undefined,
    hatchOpens: () => undefined,
    showCode: () => undefined,
    restart: () => undefined,
  });
  /** Main does a heavy job, from the box hanging over him to the ice breaking. */
  const go = async () => {
    play.hang(BOX);
    const work = play.mainWorks({ ms: 0, note: 'Main está ocupado.' });
    await vi.advanceTimersByTimeAsync(1000);
    return work;
  };
  return { play, go, waits: () => listening, drawn, stamped };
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
    play.hang(BOX);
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

  it('una caja chiquita también queda en las barras, pero no les saca el lugar a los relojes', async () => {
    const { play } = playWith();
    const light = async () => {
      void play.mainWorks({ ms: 0, load: BOX });
      await vi.advanceTimersByTimeAsync(1000);
    };
    await light();
    expect(play.iced()).toBe(false);
    expect(play.rounds().at(-1)!.jobs).toMatchObject([{ lane: 'main' }]);

    play.startClocks();
    const clocks = play.rounds();
    await light();
    expect(play.rounds()).toBe(clocks);
  });

  it('con el worker, un toque cuenta desde que la caja va para él', async () => {
    const { play, go } = playWith();
    await go();
    const handed = play.hand(BOX);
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
      expect(work).toMatchObject({ pieces: 4, longest: 100, count: 100 });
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
    const stuck = async (job: { ms: number; note?: string; silent?: boolean }) => {
      void play.mainWorks(job);
      await vi.advanceTimersByTimeAsync(1000);
      expect(play.ring()).toBeNull();
    };
    await go();
    await stuck({ ms: 1600, note: 'Main está ocupado.' });
    await stuck({ ms: 2200, note: 'Main está ocupado.', silent: true });
    await stuck({ ms: 90 }); // a light one doesn't stop the page
    expect(seen).toEqual([0, 1600, null, null]);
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

  it('main te espera cuando pregunta y mientras el worker cuenta; después de la última línea, no', async () => {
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

    await play.hand(BOX);
    const working = play.workerWorks(100);
    expect(waits()).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    await working;
    expect(waits()).toBe(false);

    void play.goodbye('Listo.');
    expect(waits()).toBe(false);
  });

  it('los dos relojes y la caja que cae en el medio son la misma ronda', async () => {
    const { play } = playWith();
    play.touch(performance.now());
    play.startClocks();
    play.tick('worker', performance.now() + 1);
    void play.mainWorks({ ms: 0, note: 'Main está ocupado.' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(play.rounds()).toHaveLength(1);
    expect(play.rounds()[0].jobs).toHaveLength(1);
    expect(play.rounds()[0].ticks?.worker).toHaveLength(1);
  });
});
