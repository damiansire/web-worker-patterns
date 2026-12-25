import { WorkerLike } from '../../../../core/domain/workers/worker-like';
import type { Scene } from '../scene/scene';
import { AGAIN, LevelPlay, PlayHost } from './level.play';

const BOX = { words: ['contar'] };

/** A level with everything around it made of paper. `during` runs while main has the box. */
function playWith(during: (play: LevelPlay) => void = () => undefined) {
  let listening = false;
  const scene = new Proxy({} as Scene, {
    get: (_, name) => (on: boolean) => {
      if (name === 'listen') listening = on;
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
    page: { startLamps: () => undefined } as PlayHost['page'],
    work: () => {
      during(play);
      return { limit: 100, count: 25 };
    },
    newWorker: () => worker,
    has: () => false,
    win: () => undefined,
    mood: () => undefined,
    iceBreaks: () => undefined,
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
  return { play, go, waits: () => listening };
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
