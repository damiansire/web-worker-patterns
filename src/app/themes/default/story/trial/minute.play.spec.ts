import { PHOTOS, PILE, TAPS } from './minute.desk';
import { MinuteHands, MinutePlay, MinuteScene, Phase } from './minute.play';
import * as words from './minute.words';

const after = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const HERE = { x: 0, y: 0 };
const HEART = { kind: 'heart' } as const;

/** The story without a drawing: everything takes its time, that is all. */
function rehearse({ helpMs = 3800, breaks = false } = {}) {
  const scene = {
    reset: vi.fn(),
    visit: vi.fn(() => after(250)),
    drop: vi.fn(),
    held: vi.fn(() => after(400)),
    pat: vi.fn(),
    send: vi.fn(() => after(350)),
    refuse: vi.fn(),
    takeAway: vi.fn(() => after(1400)),
    bring: vi.fn(() => after(900)),
    reveal: vi.fn(() => after(900)),
    attend: vi.fn(),
    onMain: vi.fn(() => after(900)),
    offMain: vi.fn(() => after(700)),
    showThreads: vi.fn(),
  } satisfies MinuteScene;
  const hands = {
    fix: vi.fn(async () => {
      await after(helpMs);
      if (breaks) throw new Error('worker');
    }),
    block: vi.fn(async () => {
      await after(2000);
      return { ms: 2000, touches: 3 };
    }),
  } satisfies MinuteHands;
  const play = new MinutePlay(scene, hands);
  const seen: Phase[] = [];

  /** Goes on for `ms`, and every 200 ms the player does what `act` says. */
  const run = async (ms: number, act: () => void = () => undefined) => {
    for (let t = 0; t < ms; t += 200) {
      await vi.advanceTimersByTimeAsync(200);
      if (seen.at(-1) !== play.phase()) seen.push(play.phase());
      act();
    }
  };
  const tapFirst = () => {
    const [first] = play.cards();
    if (first) play.tap(first.id);
    if (play.phase() === 'dare') play.drop();
  };
  const until = async (phase: Phase, act = tapFirst) => {
    for (let i = 0; i < 400 && play.phase() !== phase; i++) await run(200, act);
    expect(play.phase()).toBe(phase);
  };
  return { play, scene, hands, seen, run, tapFirst, until };
}

describe('un minuto: la historia', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('de punta a punta, haciendo siempre la de adelante', async () => {
    const { play, scene, hands, seen, until } = rehearse();
    void play.start();
    await until('over');
    expect(seen).toEqual([
      'small',
      'huge',
      'pile',
      'helped',
      'main',
      'dare',
      'main',
      'stuck',
      'main',
      'over',
    ]);
    expect(play.page()).toMatchObject({ fixed: PHOTOS.length, asked: false });
    expect(play.page().typed).toMatch(/^hola\?\?/);
    expect(play.line()).toBe(words.THE_HAND);
    expect(scene.showThreads).toHaveBeenCalledOnce();
    expect(scene.pat).toHaveBeenCalledTimes(TAPS);
    expect(hands.fix.mock.calls).toEqual([[PHOTOS[1]]]);
    expect(hands.block.mock.calls).toEqual([[PHOTOS[2]]]);
  });

  it('las primeras llegan de a una, y sin tocar nada no pasa nada más', async () => {
    const { play, scene, run, tapFirst } = rehearse();
    void play.start();
    await run(9000);
    expect(play.cards()).toHaveLength(1);
    expect(play.page().likes).toBe(0);
    tapFirst();
    expect(play.page().likes).toBe(0); // todavía va para la página
    await run(400);
    expect(play.page().likes).toBe(1);
    await run(9000);
    expect(play.cards()).toHaveLength(1);
    expect(scene.drop).toHaveBeenCalledTimes(2);
  });

  it('con una enorme en las manos la fila crece, la toquen o no, y la página no contesta', async () => {
    const { play, run, until, tapFirst } = rehearse();
    void play.start();
    await until('huge');
    expect(play.stuck()).toBe(true);
    const { likes, typed } = play.page();
    await run(20000);
    expect(play.cards()).toHaveLength(1 + PILE);
    expect(play.page()).toMatchObject({ likes, typed });
    while (play.cards()[0].kind === 'huge') tapFirst();
    await run(200);
    expect(play.stuck()).toBe(false);
    expect(play.cards()).toHaveLength(PILE);
    expect(play.phase()).toBe('pile');
  });

  it('quien toca despacio la termina con la mitad de los toques, y lee lo mismo', async () => {
    const { play, scene, run, until, tapFirst } = rehearse();
    void play.start();
    await until('huge');
    const notes = new Set<string>();
    while (play.phase() === 'huge') {
      await run(2200);
      tapFirst();
      notes.add(play.note());
    }
    expect(scene.pat.mock.calls.length).toBeLessThanOrEqual(TAPS / 2 + 1);
    expect(scene.pat).toHaveBeenLastCalledWith(expect.anything(), TAPS);
    expect([...notes]).toEqual(expect.arrayContaining([words.IT_GROWS, words.NO_ANSWER]));
  });

  it('de a una y en orden: la que espera no se hace', async () => {
    const { play, scene, run, until, tapFirst } = rehearse();
    void play.start();
    await until('huge');
    await run(6000);
    const [, second] = play.cards();
    const before = play.note();
    play.tap(second.id);
    expect(scene.refuse).toHaveBeenCalledWith(second);
    expect(play.note()).toBe(words.NOT_YET);
    expect(play.cards()).toContain(second);
    tapFirst();
    expect(play.note()).toBe(before);
  });

  it('la mano violeta cuenta mientras seguís, y su respuesta cae al final de la fila', async () => {
    const { play, run, until, hands } = rehearse();
    void play.start();
    await until('helped');
    await run(2000);
    expect(play.stuck()).toBe(false);
    expect(hands.fix).toHaveBeenCalled();
    // Con una sin hacer en las manos, la respuesta espera atrás.
    await run(8000);
    const kinds = play.cards().map((c) => c.kind);
    expect(kinds).toHaveLength(2);
    expect(kinds.at(-1)).toBe('answer');
    expect(play.note()).toBe(words.IT_IS_BACK);
    expect(play.page()).toMatchObject({ fixed: 1, asked: true }); // todavía no la puso nadie
    play.tap(play.cards()[0].id);
    await run(400);
    expect(play.note()).toBe(words.PUT_IT);
    play.tap(play.cards()[0].id);
    await run(600);
    expect(play.page()).toMatchObject({ fixed: 2, asked: false });
  });

  it('si el worker se rompe, la foto te toca a vos y la historia sigue', async () => {
    const { play, until, seen } = rehearse({ breaks: true });
    void play.start();
    await until('over');
    expect(seen.filter((phase) => phase === 'huge')).toHaveLength(2);
    expect(play.page().fixed).toBe(PHOTOS.length);
  });

  it('lo que tocás en la página también cae en la mesa, mientras haya lugar', async () => {
    const { play, scene, run } = rehearse();
    void play.start();
    await run(1000);
    for (let i = 0; i < 30; i++) play.touch(HEART, HERE);
    expect(play.cards()).toHaveLength(8);
    expect(scene.drop).toHaveBeenLastCalledWith(play.cards().at(-1), HERE);
  });

  it('main espera un rato a que termines lo que vos mismo pediste', async () => {
    const { play, run, tapFirst, until, scene } = rehearse();
    void play.start();
    await until('helped');
    for (let i = 0; i < 60 && play.page().fixed < 2; i++) await run(200, tapFirst);
    play.touch(HEART, HERE);
    await run(4000);
    expect(scene.reveal).not.toHaveBeenCalled();
    tapFirst();
    await run(1800);
    expect(scene.reveal).toHaveBeenCalledTimes(1);
    expect(play.cards()).toHaveLength(0);
  });

  it('aunque nunca dejes de tocar la página, main llega', async () => {
    const { play, until, tapFirst } = rehearse();
    void play.start();
    await until('over', () => {
      tapFirst();
      play.touch(HEART, HERE);
    });
  });

  it('con main, el toque lo atiende él', async () => {
    const { play, scene, until } = rehearse();
    void play.start();
    await until('main');
    const { likes } = play.page();
    play.touch(HEART, HERE);
    expect(scene.attend).toHaveBeenCalledWith(HERE);
    expect(play.page().likes).toBe(likes + 1);
    expect(play.cards()).toHaveLength(0);
  });

  it('lo que se escribe en la página también cae en la mesa, y con main se lee enseguida', async () => {
    const { play, until } = rehearse();
    const letter = { kind: 'key', label: 'z', letters: 'z' } as const;
    void play.start();
    await until('small');
    play.touch(letter, HERE);
    expect(play.cards().at(-1)).toMatchObject({ ...letter, mine: true });
    expect(play.page().typed).not.toContain('z');
    await until('dare', () => play.tap(play.cards()[0]?.id ?? 0));
    const { typed } = play.page();
    play.touch(letter, HERE);
    expect(play.page().typed).toBe(`${typed}z`);
  });

  it('la última foto es de main: antes no se puede pedir, y su botón también se la suelta', async () => {
    const { play, scene, run, until, tapFirst } = rehearse();
    void play.start();
    expect(play.offers()).toBe(true);
    await until('helped');
    for (let i = 0; i < 60 && play.page().fixed < 2; i++) await run(200, tapFirst);
    expect(play.offers()).toBe(false);
    play.press(HERE);
    expect(play.cards().map((card) => card.kind)).toEqual(['poke']);
    await until('dare', () => play.tap(play.cards()[0]?.id ?? 0));
    expect(play.offers()).toBe(true);
    play.press(HERE);
    await run(400);
    expect(scene.onMain).toHaveBeenCalledTimes(1);
    expect(play.page()).toMatchObject({ fixed: 2, asked: true });
  });

  it.each([400, 3000, 9000, 13000])('pedir una foto a los %i ms no traba nada', async (ms) => {
    const { play, run, until, tapFirst } = rehearse();
    void play.start();
    await run(ms, tapFirst);
    play.press(HERE);
    play.press(HERE);
    await until('over');
  });

  it('tocando cualquier cosa en cualquier momento, siempre se llega al final', async () => {
    for (let seed = 1; seed <= 25; seed++) {
      let state = seed * 7919;
      const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
      const { play, until, tapFirst } = rehearse({ helpMs: 500 + random() * 6000 });
      void play.start();
      await until('over', () => {
        const dice = random();
        if (dice < 0.55) tapFirst();
        else if (dice < 0.65) play.touch(HEART, HERE);
        else if (dice < 0.75) play.press(HERE);
        else if (dice < 0.85) play.tap(play.cards().at(-1)?.id ?? 0);
        else if (dice < 0.9) play.drop();
      });
      play.stop();
    }
  });

  it('empezar otra vez deja todo como al principio, aunque sea a mitad de camino', async () => {
    const { play, until, run, scene } = rehearse();
    void play.start();
    await until('huge');
    await run(3000);
    void play.start();
    await run(1000);
    expect(scene.reset).toHaveBeenCalledTimes(2);
    expect(play.stuck()).toBe(false);
    expect(play.page()).toMatchObject({ likes: 0, typed: '', fixed: 0 });
    expect(play.cards()).toHaveLength(1);
    await until('over');
  });

  it('al irse, lo que quedaba no sigue', async () => {
    const { play, run, tapFirst, until, scene } = rehearse();
    void play.start();
    await until('huge');
    play.stop();
    const drops = scene.drop.mock.calls.length;
    await run(8000, tapFirst);
    expect(scene.drop.mock.calls.length).toBe(drops);
    expect(scene.reveal).not.toHaveBeenCalled();
  });
});
