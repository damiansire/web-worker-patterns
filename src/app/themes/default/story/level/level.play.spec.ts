import type { Scene } from '../scene/scene';
import { LevelPlay, PlayHost } from './level.play';

const BOX = { words: ['contar'] };

/** A level with everything around it made of paper. `during` runs while main has the box. */
function playWith(during: (play: LevelPlay) => void = () => undefined) {
  const scene = new Proxy({} as Scene, { get: () => () => Promise.resolve() });
  const play: LevelPlay = new LevelPlay({
    scene,
    page: { startLamps: () => undefined } as PlayHost['page'],
    work: () => {
      during(play);
      return { limit: 100, count: 25 };
    },
    newWorker: () => {
      throw new Error('nobody called a worker');
    },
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
  return { play, go };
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
