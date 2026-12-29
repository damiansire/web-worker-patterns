import { signal } from '@angular/core';
import type { Scene } from '../scene/scene';
import { INTRO_STEP_IDS, IntroStepId } from '../story.levels';
import { Desk, EMPTY_DESK } from './intro.desk';
import { IntroHost, IntroPlay, Line, Reply } from './intro.play';
import type { IntroProps } from './intro.props';
import { tellIntro } from './intro.script';

const SECOND = 1000;
const MINUTE = 60_000;
const NOWHERE = { x: 0, y: 0 };
const after = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

/** The talk on a stage without a drawing: everything takes its time, and nothing is seen. */
function rehearse({ from = 0, missing = null as string | null, desk = signal(EMPTY_DESK) } = {}) {
  const lines: Line[] = [];
  const finished: IntroStepId[] = [];
  const scene = {
    hang: vi.fn(),
    invite: vi.fn(),
    listen: vi.fn((_how: string | null) => undefined),
    callYou: vi.fn(),
    pause: vi.fn(),
    dropOnMain: vi.fn(async () => {
      await after(700);
      play.onCue({ kind: 'hold' });
      await after(200);
    }),
    thaw: vi.fn(() => after(500)),
  };
  const props = {
    put: vi.fn(),
    tug: vi.fn(),
    seal: vi.fn(),
    peek: vi.fn(),
    hands: vi.fn(),
    wait: vi.fn(),
    rest: vi.fn(),
    stampGlass: vi.fn(() => play.step() !== 'hello' && play.step() !== 'code'),
    read: vi.fn(() => after(2600)),
    fall: vi.fn(() => after(320)),
    take: vi.fn((_card: unknown, _left: unknown, pace: number) => after(700 * pace)),
    stamp: vi.fn((pace: number) => after(230 * pace)),
    putAway: vi.fn((pace: number) => after(400 * pace)),
    turn: vi.fn(() => after(1500)),
  };
  const page = { spot: () => NOWHERE, value: () => desk().typed, write: vi.fn() };
  const host: IntroHost = {
    scene: scene as unknown as Scene,
    props: props as unknown as IntroProps,
    box: () => ({ words: [] }),
    desk,
    page: () => page,
    finished: (step) => finished.push(step),
    missing: () => missing,
  };
  const play = new IntroPlay(host);
  const show = play.show.bind(play);
  play.show = (text, who) => {
    show(text, who);
    const line = play.line()!;
    if (lines.at(-1) !== line) lines.push(line);
  };
  void play.run((p) => tellIntro(p, from));
  /** Whose turn it is: the answer that waits, or the heart. */
  const waits = () => play.reply()?.id ?? (play.pointing() ? 'heart' : null);
  /** Goes on until it is the player's turn, or until there is nothing else to say. */
  const goOn = async () => {
    for (let s = 0; s < 60 && !waits() && !play.told(); s++) await pass(SECOND);
    return waits();
  };
  /** And does what there is to do. */
  const answer = async () => {
    const id = await goOn();
    if (id === 'heart') void play.drop({ kind: 'heart' });
    else if (id) play.choose(id as Reply['id']);
    await pass(0);
    return id;
  };
  return {
    play,
    lines,
    finished,
    scene,
    props,
    desk,
    waits,
    goOn,
    answer,
    says: () => play.line()?.text ?? '',
  };
}

const step = (id: IntroStepId) => INTRO_STEP_IDS.indexOf(id);

describe('la charla de «Conocé a main»', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('sigue sola hasta que te toca, y ahí te espera todo lo que haga falta', async () => {
    const { finished, waits, goOn, answer, says } = rehearse();
    const turns: (string | null)[] = [];
    for (let turn = await goOn(); turn; turn = await goOn()) {
      const asked = says();
      // Ten minutes later nobody did it for you, and he is still asking for the same.
      await pass(10 * MINUTE);
      expect(waits()).toBe(turn);
      expect(says()).toBe(asked);
      turns.push(await answer());
    }
    expect(turns).toEqual(['greet', 'code', 'heart', 'five', 'box', 'heart']);
    expect(finished).toEqual([...INTRO_STEP_IDS]);
  });

  it('si tardás te llama dos veces, de una manera que sus manos le permitan', async () => {
    const { goOn, answer, lines, scene, says, play } = rehearse();
    const called: string[] = [];
    while (await goOn()) {
      const [asked, said] = [says(), lines.length];
      scene.callYou.mockClear();
      await pass(5 * MINUTE);
      expect(lines.length - said).toBe(2);
      // With the box in his arms he can't talk, not even for this.
      const who = play.iced() ? 'note' : 'main';
      expect(lines.slice(said).map((line) => line.who)).toEqual([who, who]);
      expect(says()).toBe(asked);
      called.push(scene.callYou.mock.calls.join(' '));
      await answer();
    }
    // From the third one on he has the stamp in his hand, and he uses it.
    expect(called).toEqual([...Array(2).fill('knock play'), ...Array(4).fill('jump play')]);
  });

  it('main te espera en cada turno, estirando la mano si te pide algo, y cuando contestás ya no', async () => {
    const { scene, answer } = rehearse();
    for (let turn = 0; turn < 6; turn++) await answer();
    const calls = scene.listen.mock.calls.map(([how]) => how);
    const changes = calls.filter((how, i) => how !== calls[i - 1]);
    const waits = ['close', 'reach', 'close', 'close', 'close', 'close'];
    expect(changes).toEqual(waits.flatMap((how) => [how, null]));
  });

  it('en tu turno no hay nada que perderse, salvo que main esté con lo que tocaste', async () => {
    const { play } = rehearse({ from: step('tray') });
    await pass(SECOND);
    expect(play.idle).toBe(true);
    void play.drop({ kind: 'heart' });
    await pass(SECOND);
    expect(play.idle).toBe(false);
  });

  it('cada línea entra de una mirada, y en dos renglones de un celular', async () => {
    const all = new Set<string>();
    for (const missing of [null, 'Con algo pesado']) {
      const { play, lines, answer } = rehearse({ missing });
      for (let turn = 0; turn < 6; turn++) await answer();
      for (let i = 0; i < 12; i++) void play.drop({ kind: 'heart' });
      await pass(MINUTE);
      expect(play.told()).toBe(true);
      for (const { text } of lines) all.add(text);
    }
    expect(all.size).toBeGreaterThan(20);
    for (const text of all) {
      expect(text.split(' ').length, text).toBeLessThanOrEqual(12);
      expect(text, text).toMatch(/^[A-ZÁÉÍÓÚÑ¡¿].*[.!?…]$/);
      expect(rowsOf(text, 30), text).toBeLessThanOrEqual(2);
    }
  });

  it('en el primer minuto no dice nada que haya que saber de antes', async () => {
    const { play, lines, answer } = rehearse();
    while (play.step() !== 'busy') await answer(); // hasta la caja
    for (const { text } of lines) {
      expect(text, text).not.toMatch(/javascript|css|worker|principal|event loop/i);
      // Un hilo y el código, sí: los explica ahí mismo.
      if (/hilo/.test(text)) expect(text).toContain('hago una cosa por vez');
      if (/código/.test(text)) expect(text).toContain('me dice qué hacer');
    }
  });

  it('contestarle sirve enseguida, sin esperar a que termine de hablar', async () => {
    const { play, says, props } = rehearse();
    await pass(300);
    expect(play.reply()?.id).toBe('greet');
    play.choose('greet');
    await pass(50);
    expect(says()).toContain('¡Jiji!');
    expect(props.tug).toHaveBeenCalled();
    expect(play.reply()).toBeNull();
    await pass(9000);
    expect(play.step()).toBe('code');
  });

  it('tocar a main es saludarlo', async () => {
    const { play, says } = rehearse();
    await pass(300);
    play.onTouch({ who: 'main', at: 0, ...NOWHERE }, NOWHERE);
    await pass(50);
    expect(says()).toContain('¡Jiji!');
  });

  it('tocar la caja que cuelga es dársela', async () => {
    const { play, scene } = rehearse({ from: step('busy') });
    await pass(300);
    play.onTouch({ who: 'box', at: 0, ...NOWHERE }, NOWHERE);
    await pass(300);
    expect(scene.dropOnMain).toHaveBeenCalled();
  });

  it('al golpear la puerta se asoman, salvo con la página trabada', async () => {
    const { play, props } = rehearse({ from: step('busy') });
    const knock = () => play.onTouch({ who: 'door', at: 0, ...NOWHERE }, NOWHERE);
    await pass(300);
    knock();
    expect(props.peek).toHaveBeenCalledWith(true);

    props.peek.mockClear();
    play.choose('box');
    await pass(3000);
    expect(play.iced()).toBe(true);
    knock();
    expect(props.peek).not.toHaveBeenCalled();
  });

  it('con main ocupado lo que tocás espera en orden, y la página cambia recién cuando lo hace', async () => {
    const { play, desk, says, props } = rehearse({ from: step('busy') });
    play.choose('box');
    await pass(3000);
    expect(play.iced()).toBe(true);
    expect(props.hands).toHaveBeenLastCalledWith(false);

    void play.drop({ kind: 'heart' });
    void play.drop({ kind: 'key', label: 'a', text: 'a' });
    play.onTouch({ who: 'main', at: 0, ...NOWHERE }, NOWHERE);
    await pass(400);
    expect(says()).toBe('Ya son 3 los que esperan en la bandeja.');
    expect(play.pointing()).toBe(false);
    expect(desk().tray.map((card) => card.kind)).toEqual(['heart', 'key', 'poke']);
    expect(desk()).toMatchObject({ likes: 0, typed: '', done: 0 });

    await pass(MINUTE / 2);
    expect(play.iced()).toBe(false);
    expect(props.take.mock.calls.map(([card]) => (card as { kind: string }).kind)).toEqual([
      'heart',
      'key',
      'poke',
    ]);
    expect(desk()).toMatchObject({ likes: 1, typed: 'a', done: 3 });
  });

  it('termina la tarjeta que tiene en las manos antes de tomar la caja', async () => {
    const { play, desk, scene } = rehearse({ from: step('busy') });
    await pass(200);
    void play.drop({ kind: 'heart' });
    await pass(400);
    play.choose('box');
    void play.drop({ kind: 'heart' });
    await pass(400);
    expect(scene.dropOnMain).not.toHaveBeenCalled();
    await pass(4000);
    expect(scene.dropOnMain).toHaveBeenCalled();
    expect(desk()).toMatchObject({ likes: 1, done: 1 });
    expect(desk().tray).toHaveLength(1);
  });

  it('las cinco juntas salen en orden', async () => {
    const { play, desk } = rehearse({ from: step('tray') });
    await pass(300);
    void play.drop({ kind: 'heart' });
    await pass(14_000);
    play.choose('five');
    await pass(1000);
    expect(desk().tray.length).toBeGreaterThan(2);
    await pass(12_000);
    expect(desk()).toMatchObject({ likes: 2, typed: 'hola', tray: [] });
  });

  it('varias juntas también se pueden mandar a mano, y entonces no van las del botón', async () => {
    const { play, desk, says, answer, waits } = rehearse({ from: step('tray') });
    await answer();
    for (let s = 0; s < 60 && waits() !== 'five'; s++) await pass(SECOND);
    // One by one main gets to them, and that isn't what he asked about.
    for (let i = 0; i < 3; i++) {
      void play.drop({ kind: 'heart' });
      await pass(3 * SECOND);
    }
    expect(waits()).toBe('five');
    for (let i = 0; i < 4; i++) {
      void play.drop({ kind: 'heart' });
      await pass(150);
    }
    expect(waits()).toBeNull();
    expect(says()).toBe('De a una. Las demás esperan en la bandeja.');
    await pass(20 * SECOND);
    expect(desk()).toMatchObject({ likes: 8, typed: '' });
  });

  it('las que ya venían cayendo no contestan por vos antes de que se lea la pregunta', async () => {
    const { play, says, waits, answer } = rehearse({ from: step('tray') });
    await answer();
    for (let s = 0; s < 60 && !says().startsWith('¡Hecho!'); s++) await pass(SECOND);
    for (let i = 0; i < 60 && waits() !== 'five'; i++) {
      void play.drop({ kind: 'heart' });
      await pass(100);
    }
    void play.drop({ kind: 'heart' });
    await pass(SECOND);
    expect(waits()).toBe('five');
    await pass(SECOND);
    void play.drop({ kind: 'heart' });
    expect(waits()).toBeNull();
  });

  it('no te saca el corazón mientras lo estás tocando', async () => {
    const { play, answer } = rehearse({ from: step('tray') });
    await answer();
    await answer();
    await pass(SECOND);
    for (let i = 0; i < 40; i++) {
      void play.drop({ kind: 'heart' });
      await pass(1400);
    }
    expect(play.step()).toBe('tray');
    await pass(20_000);
    expect(play.step()).toBe('busy');
  });

  it('en pausa no sigue nada', async () => {
    const { play, says, scene } = rehearse();
    play.choose('greet');
    await pass(500);
    play.pause();
    const said = says();
    await pass(MINUTE);
    expect(says()).toBe(said);
    expect(scene.pause).toHaveBeenLastCalledWith(true);
    play.resume();
    await pass(12_000);
    expect(says()).not.toBe(said);
  });

  it('salir del paso corta todo lo que iba a pasar', async () => {
    const { play, lines, finished } = rehearse();
    play.choose('greet');
    await pass(1000);
    play.end();
    const said = lines.length;
    await pass(MINUTE);
    expect(lines).toHaveLength(said);
    expect(finished).toEqual([]);
  });

  it('lo que le hiciste a la página queda de un paso al otro, y lo que esperaba no', async () => {
    const desk = signal<Desk>({
      ...EMPTY_DESK,
      likes: 3,
      typed: 'hola',
      done: 7,
      tray: [{ id: 8, kind: 'heart' }],
    });
    rehearse({ from: step('busy'), desk });
    await pass(300);
    expect(desk()).toMatchObject({ likes: 3, typed: 'hola', tray: [] });
  });

  it('si te salteaste un paso, al final te lo ofrece en lugar del sello', async () => {
    const skipped = rehearse({ from: step('recap'), missing: 'Su bandeja' });
    await pass(MINUTE);
    expect(skipped.says()).toBe('Te falta ver «Su bandeja». ¿Vamos?');
    expect(skipped.props.seal).not.toHaveBeenCalled();

    const whole = rehearse({ from: step('recap') });
    await pass(MINUTE);
    expect(whole.props.seal).toHaveBeenCalled();
    expect(whole.scene.invite).toHaveBeenCalledWith(true);
  });
});

/** How many rows a text takes, with that many letters in each. */
function rowsOf(text: string, letters: number): number {
  let rows = 1;
  let used = 0;
  for (const word of text.split(' ')) {
    if (used && used + 1 + word.length > letters) {
      rows += 1;
      used = word.length;
    } else {
      used += (used ? 1 : 0) + word.length;
    }
  }
  return rows;
}
