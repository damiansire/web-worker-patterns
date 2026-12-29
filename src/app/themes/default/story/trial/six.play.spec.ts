import { bestFor, comesBack, fateOf, Job, Place, PLACES, wellPlaced } from './six.deal';
import { Phase, SixBook, SixHands, SixPlay, SixScene } from './six.play';
import {
  FIRST_LINE,
  NEXT_ROUND,
  NOT_YET,
  READY,
  SHOW_ME,
  THE_RULE,
  WAIT_FOR_IT,
} from './six.words';

const after = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** A round without a drawing and without real work: everything takes its time, that is all. */
function rehearse({ workMs = 1600, breaks = false } = {}) {
  const log: string[] = [];
  const seen = (name: string, ms: number) =>
    vi.fn(async (job: Job) => {
      log.push(`${name} ${job.id}`);
      await after(ms);
    });
  const scene = {
    hang: seen('hang', 400),
    onMain: seen('onMain', 900),
    offMain: seen('offMain', 600),
    inHands: seen('inHands', 400),
    post: seen('post', 400),
    caught: seen('caught', 700),
    answer: seen('answer', 2000),
    giveBack: seen('giveBack', 900),
    cut: seen('cut', 600),
    pieces: vi.fn(),
    bin: seen('bin', 500),
    refuse: seen('refuse', 700),
    land: seen('land', 400),
    yourTurn: vi.fn(),
    callThem: vi.fn(),
    cheer: vi.fn(),
    dress: vi.fn(),
  } satisfies SixScene;
  let orders = 0;
  // As a real worker: one job after the other.
  let queue = Promise.resolve();
  const hands = {
    get busy() {
      return orders > 0;
    },
    now: vi.fn((job: Job) => (job.kind === 'sum' ? { total: 5 } : {})),
    block: vi.fn(async () => {
      await after(workMs);
      return { ms: workMs, touches: 0 };
    }),
    inPieces: vi.fn(async () => {
      await after(workMs * 2);
      return { longestMs: 12 };
    }),
    away: vi.fn((job: Job) => {
      orders++;
      const queued = orders > 1;
      const done = queue.then(async () => {
        await after(job.kind === 'sum' ? 1 : workMs);
        orders--;
        if (breaks) throw new Error('worker');
        const trip = { ms: 1, totalMs: 20, queued };
        return comesBack(fateOf(job, 'worker')) ? { ...trip, noPage: 'no document' } : trip;
      });
      queue = done.then(
        () => undefined,
        () => undefined,
      );
      return done;
    }),
  } satisfies SixHands;
  const book = {
    leaveRound: vi.fn<SixBook['leaveRound']>(() => null),
    farewell: vi.fn<SixBook['farewell']>(() => null),
  } satisfies SixBook;
  const play = new SixPlay(scene, hands, book, () => 0.37);

  /**
   * Plays the whole round: `answer` says where each box goes, and how many tries it had. At the end
   * the button of the page is pressed, unless `until` says to stop before.
   */
  const playRound = async (
    answer: (job: Job, tries: number) => Place,
    round = 1,
    until: Phase = 'over',
  ) => {
    const tries = new Map<number, number>();
    void play.start(round);
    for (let i = 0; i < 400 && play.phase() !== until; i++) {
      await vi.advanceTimersByTimeAsync(200);
      if (play.phase() === 'ready' && until !== 'ready') play.press();
      const job = play.job();
      if (play.phase() !== 'choose' || !job) continue;
      const tried = tries.get(job.id) ?? 0;
      tries.set(job.id, tried + 1);
      play.give(answer(job, tried));
    }
  };
  return { play, scene, hands, book, log, playRound };
}

describe('a round of "Seis cajas"', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('with every box in its place, nothing blocks the page', async () => {
    for (const round of [1, 2, 3]) {
      const { play, hands, playRound } = rehearse();
      await playRound((job) => bestFor(job)[0], round);
      expect(play.phase()).toBe('over');
      expect(play.score()).toEqual({ well: 6, of: 6, stuckMs: 0 });
      expect(hands.block).not.toHaveBeenCalled();
    }
  });

  it('whoever said that they already know has to show it, once', () => {
    const { play } = rehearse();
    const opens = (...how: [number?, boolean?]) => {
      void play.start(...how);
      return play.line()?.text;
    };
    expect(opens()).toBe(FIRST_LINE);
    expect(opens(1, true)).toBe(SHOW_ME);
    expect(opens(2)).toBe(NEXT_ROUND);
  });

  it('nobody gets stuck, wherever they send the boxes', async () => {
    for (const place of PLACES) {
      const { play, playRound } = rehearse();
      // Stubborn: always the same place first, and then again, until it is clear.
      await playRound((job, tries) => (tries < 2 ? place : 'main'));
      expect(play.phase(), place).toBe('over');
      expect(play.given(), place).toHaveLength(6);
      for (const { slot } of play.jobs()) expect(play.filled(), place).toContain(slot);
    }
  });

  it('counts a box as well placed only at the first try', async () => {
    const { play, playRound } = rehearse();
    await playRound((job, tries) => (tries ? bestFor(job)[0] : 'trash'));
    expect(play.given().filter(wellPlaced)).toHaveLength(1);
  });

  it('while the worker is at it, the next box comes and main does it', async () => {
    const { play, log } = rehearse({ workMs: 5000 });
    void play.start();
    await vi.advanceTimersByTimeAsync(500);
    play.give('worker');
    await vi.advanceTimersByTimeAsync(1600);
    expect(play.phase()).toBe('choose');
    expect(play.job()?.kind).toBe('sum');
    play.give('main');
    await vi.advanceTimersByTimeAsync(1000);
    expect(play.filled()).toEqual(new Set(['total']));
    expect(log).not.toContain('answer 0');
  });

  it('what gets to the worker while he is busy waits for its turn', async () => {
    const { play, log } = rehearse({ workMs: 3000 });
    void play.start();
    await vi.advanceTimersByTimeAsync(500);
    play.give('worker');
    await vi.advanceTimersByTimeAsync(1600);
    play.give('worker');
    await vi.advanceTimersByTimeAsync(1000);
    // Nobody waits for him: the third one is already there.
    expect(play.job()?.kind).toBe('stars');
    await vi.advanceTimersByTimeAsync(8000);
    expect(log.indexOf('answer 0')).toBeLessThan(log.indexOf('caught 1'));
    expect(play.line()?.text).toContain('Esperó');
  });

  it('nobody waits either for his arms, that are slower than the real job', async () => {
    const { play, hands, scene } = rehearse({ workMs: 300 });
    void play.start();
    const give = async (kind: Job['kind'], ms = 1600) => {
      expect([play.phase(), play.job()?.kind]).toEqual(['choose', kind]);
      play.give('worker');
      await vi.advanceTimersByTimeAsync(ms);
    };
    await vi.advanceTimersByTimeAsync(500);
    await give('photo');
    // The photo is done: he is still handing it over.
    expect(hands.busy).toBe(false);
    await give('sum', 1000);
    await give('stars', 1000);
    expect([play.phase(), play.job()?.id]).toEqual(['choose', 3]);
    // The stars come back by themselves, and wait for the one that is out.
    await vi.advanceTimersByTimeAsync(9000);
    expect(scene.giveBack).toHaveBeenCalledExactlyOnceWith(play.jobs()[2], true);
    expect(play.line()?.text).toContain('las estrellas');
    expect(play.job()?.id).toBe(3);
    play.give('trash');
    await vi.advanceTimersByTimeAsync(1000);
    expect([play.phase(), play.job()?.kind]).toEqual(['choose', 'stars']);
  });

  it('if the worker breaks, the box comes back and somebody else can do it', async () => {
    const { play, playRound } = rehearse({ breaks: true });
    await playRound((_, tries) => (tries ? 'main' : 'worker'));
    expect(play.phase()).toBe('over');
    expect(play.given()).toHaveLength(6);
  });

  it('the button of the page always answers: before its time, and once it is over', async () => {
    const { play, scene, playRound } = rehearse();
    let early = '';
    await playRound((job) => {
      play.press();
      early ||= play.line()?.text ?? '';
      return bestFor(job)[0];
    });
    expect(early).toBe(NOT_YET);
    expect(scene.cheer).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(5000);
    play.press();
    play.press(); // the plane is still flying
    expect(scene.cheer).toHaveBeenCalledTimes(2);
    // His words are up there now: if he jumped, they would cover his face.
    expect(scene.cheer.mock.calls.map(([, jumps]) => jumps)).toEqual([true, false]);
  });

  it('with a big one on main it says nothing: he tells how many touches there were', async () => {
    const { play } = rehearse();
    void play.start();
    await vi.advanceTimersByTimeAsync(500);
    play.give('main');
    await vi.advanceTimersByTimeAsync(1000);
    expect(play.stuck()).toBe(true);
    play.press();
    expect(play.line()).toBeNull();
    await vi.advanceTimersByTimeAsync(2000);
    expect(play.line()?.sorry).toBe(true);
  });

  it('with the last one still at work, it says to wait', async () => {
    const { play } = rehearse({ workMs: 30_000 });
    void play.start();
    for (let i = 0; i < 100 && play.phase() !== 'waiting'; i++) {
      await vi.advanceTimersByTimeAsync(200);
      const job = play.job();
      if (play.phase() === 'choose' && job) play.give(bestFor(job)[0]);
    }
    play.press();
    expect(play.line()?.text).toBe(WAIT_FOR_IT);
    play.stop();
  });

  it('under the list of levels, what main says waits', async () => {
    const { play, playRound } = rehearse();
    await playRound((job) => bestFor(job)[0]);
    const { text } = play.line()!;
    play.pause();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(play.line()?.text).toBe(text);
    play.resume(true);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(play.line()?.text).toBe(THE_RULE);
  });

  it('with a box in the air main waits for the player, and once it is given he doesn’t', async () => {
    const { play, scene } = rehearse();
    void play.start();
    expect(scene.yourTurn).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(play.phase()).toBe('choose');
    expect(scene.yourTurn).toHaveBeenCalledExactlyOnceWith('box');
    // He only said once that there is no hurry, and the question is back.
    expect(scene.callThem.mock.calls).toEqual([['jump']]);
    expect(play.line()?.text).toBe(FIRST_LINE);
    play.give('main');
    await vi.advanceTimersByTimeAsync(0);
    expect(scene.yourTurn).toHaveBeenLastCalledWith(null);
  });

  it('under the list of levels he doesn’t call anybody', async () => {
    const { play, scene } = rehearse();
    void play.start();
    await vi.advanceTimersByTimeAsync(5000);
    play.pause();
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(scene.callThem).not.toHaveBeenCalled();
    play.resume(true);
    await vi.advanceTimersByTimeAsync(40_000);
    expect(scene.callThem).toHaveBeenCalledExactlyOnceWith('jump');
  });

  it('the prize waits for whoever won it: nobody presses the button for them', async () => {
    const { play, scene, playRound } = rehearse();
    await playRound((job) => bestFor(job)[0], 1, 'ready');
    expect(scene.yourTurn).toHaveBeenLastCalledWith('button');
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(play.phase()).toBe('ready');
    expect(play.line()?.text).toBe(READY);
    expect(scene.cheer).not.toHaveBeenCalled();
    // Main called twice meanwhile, and that was all.
    expect(scene.callThem.mock.calls).toEqual([['knock'], ['play']]);

    play.press();
    await vi.advanceTimersByTimeAsync(0);
    expect(scene.yourTurn).toHaveBeenLastCalledWith(null);
    expect(scene.cheer).toHaveBeenCalledExactlyOnceWith(1, true);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(play.phase()).toBe('over');
    expect(play.line()?.text).toBe(THE_RULE);
  });

  it('pressed too soon, main says what is missing; with the box in his arms, he can’t', async () => {
    const { play } = rehearse();
    void play.start(2); // here the button looks ready from the start
    await vi.advanceTimersByTimeAsync(500);
    play.press();
    expect(play.line()).toMatchObject({ who: 'main', text: NOT_YET });
    play.give('main');
    await vi.advanceTimersByTimeAsync(1000);
    expect(play.stuck()).toBe(true);
    play.press();
    expect(play.line()).toBeNull();
  });

  it('with none in its place there is no party, and main tells what to do next time', async () => {
    const { play, scene, playRound } = rehearse();
    // The very worst: the big ones on main, and the small ones on a trip.
    const worst: Readonly<Record<Job['kind'], Place>> = {
      photo: 'main',
      stars: 'main',
      sort: 'main',
      sum: 'worker',
      button: 'worker',
    };
    await playRound((job, tries) => (tries ? 'main' : worst[job.kind]));
    expect(play.score().well).toBe(0);
    expect(scene.cheer).toHaveBeenCalledExactlyOnceWith(0, true);
    expect(play.line()?.sorry).toBe(true);
    await vi.advanceTimersByTimeAsync(4000);
    expect(play.line()?.about).toBe(0);
    await vi.advanceTimersByTimeAsync(5000);
    expect(play.line()?.text).toBe(THE_RULE);
  });

  it('at the end every box can be asked about, over whatever main was saying', async () => {
    const { play, playRound } = rehearse();
    await playRound((job) => bestFor(job)[0]);
    for (const one of play.given()) {
      play.ask(one);
      await vi.advanceTimersByTimeAsync(300);
      expect(play.line()?.about).toBe(one.job.id);
    }
    await vi.advanceTimersByTimeAsync(20_000);
    expect(play.line()?.text).toBe(THE_RULE);
  });

  it('each round is written down once, and main compares it with the best one before it', async () => {
    const { play, book, playRound } = rehearse();
    await playRound((job) => bestFor(job)[0]);
    expect(book.leaveRound).toHaveBeenCalledExactlyOnceWith({ well: 6, of: 6, stuckMs: 0 });
    expect(play.line()?.text).not.toContain('Antes');
    book.leaveRound.mockReturnValueOnce({ well: 3, stuckMs: 0 });
    await playRound((job) => bestFor(job)[0], 2);
    expect(book.leaveRound).toHaveBeenCalledTimes(2);
    expect(play.line()?.text).toContain('Antes, 3 de 6');
  });

  it('after the first round main tells all that was played, and not after the next ones', async () => {
    const { play, scene, book, playRound } = rehearse();
    book.farewell.mockReturnValue('¡Llegaste al final!');
    await playRound((job) => bestFor(job)[0]);
    expect(play.line()?.text).toBe('¡Llegaste al final!');
    expect(scene.dress).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(play.line()?.text).toBe(THE_RULE);
    await playRound((job) => bestFor(job)[0], 2);
    expect(play.line()?.text).not.toBe('¡Llegaste al final!');
    expect(scene.dress).toHaveBeenCalledOnce();
  });

  it('starting another round leaves the previous one behind', async () => {
    const { play, hands } = rehearse();
    void play.start();
    await vi.advanceTimersByTimeAsync(500);
    play.give('main');
    await vi.advanceTimersByTimeAsync(1000);
    void play.start(2);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(hands.block).toHaveBeenCalledOnce();
    expect(play.given()).toEqual([]);
    expect(play.phase()).toBe('choose');
  });
});
