import { signal } from '@angular/core';
import type { Scene } from '../scene/scene';
import { INTRO_STEP_IDS, IntroStepId } from '../story.levels';
import { Desk, EMPTY_DESK } from './intro.desk';
import { IntroHost, IntroPlay, Line } from './intro.play';
import type { IntroProps } from './intro.props';
import { tellIntro } from './intro.script';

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
  return { play, lines, finished, scene, props, desk, says: () => play.line()?.text ?? '' };
}

const step = (id: IntroStepId) => INTRO_STEP_IDS.indexOf(id);

describe('la charla de «Conocé a main»', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('sigue sola hasta la caja, y ahí espera el primer toque todo lo que haga falta', async () => {
    const { play, finished, scene } = rehearse();
    await pass(2 * MINUTE);
    expect(finished).toEqual(['hello', 'code', 'tray']);
    expect(play.step()).toBe('busy');
    expect(play.iced()).toBe(true);
    expect(play.pointing()).toBe(true);

    await pass(10 * MINUTE);
    expect(play.step()).toBe('busy');
    expect(scene.thaw).not.toHaveBeenCalled();

    void play.drop({ kind: 'heart' });
    await pass(MINUTE);
    expect(finished).toEqual([...INTRO_STEP_IDS]);
    expect(play.told()).toBe(true);
  });

  it('cada línea entra de una mirada, y en dos renglones de un celular', async () => {
    const all = new Set<string>();
    for (const missing of [null, 'Con algo pesado']) {
      const { play, lines } = rehearse({ missing });
      play.choose('greet');
      await pass(2 * MINUTE);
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
    const { play, lines } = rehearse();
    await pass(2 * MINUTE); // sin tocar nada, hasta la caja
    expect(play.step()).toBe('busy');
    for (const { text } of lines) {
      expect(text, text).not.toMatch(/javascript|css|worker|principal|event loop/i);
      // Un hilo y el código, sí: los explica ahí mismo.
      if (/hilo/.test(text)) expect(text).toContain('hago una cosa por vez');
      if (/código/.test(text)) expect(text).toContain('me dice qué hacer');
    }
  });

  it('contestarle corta lo que estaba diciendo', async () => {
    const { play, says, props } = rehearse();
    await pass(300);
    expect(play.reply()?.id).toBe('greet');
    play.choose('greet');
    await pass(50);
    expect(says()).toContain('¡Jiji!');
    expect(props.tug).toHaveBeenCalled();
    expect(play.reply()).toBeNull();
    // It was already answered: it isn't offered again.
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

  it('no te saca el corazón mientras lo estás tocando', async () => {
    const { play } = rehearse({ from: step('tray') });
    await pass(60_000 / 2);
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
