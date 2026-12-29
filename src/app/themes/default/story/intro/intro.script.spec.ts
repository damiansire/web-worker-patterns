import type { Scene } from '../scene/scene';
import { INTRO_STEP_IDS, IntroStepId } from '../story.levels';
import { IntroHost, IntroPlay } from './intro.play';
import type { IntroProps } from './intro.props';
import { tellIntro } from './intro.script';

const MINUTE = 60_000;
const NOWHERE = { x: 0, y: 0 };
const after = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

/** The talk on a stage without a drawing: everything takes its time, and nothing is seen. */
function rehearse({ from = 0, missing = null as string | null, didCards = true } = {}) {
  const lines: string[] = [];
  const finished: IntroStepId[] = [];
  const scene = { invite: vi.fn(), pause: vi.fn() };
  const props = {
    put: vi.fn(),
    tug: vi.fn(),
    seal: vi.fn(),
    peek: vi.fn(),
    read: vi.fn(() => after(2600)),
    fall: vi.fn(() => after(320)),
    turn: vi.fn(() => after(1500)),
  };
  const host: IntroHost = {
    scene: scene as unknown as Scene,
    props: props as unknown as IntroProps,
    didCards,
    finished: (step) => finished.push(step),
    missing: () => missing,
    hand: () => NOWHERE,
  };
  const play = new IntroPlay(host);
  const show = play.show.bind(play);
  play.show = (text) => {
    show(text);
    if (lines.at(-1) !== play.line()) lines.push(play.line());
  };
  void play.run((p) => tellIntro(p, from));
  return { play, lines, finished, scene, props };
}

const step = (id: IntroStepId) => INTRO_STEP_IDS.indexOf(id);

describe('la charla de «Conocé a main»', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('sigue sola hasta el final, conteste alguien o no, y no dura ni un minuto', async () => {
    const { play, finished, props, scene } = rehearse();
    await pass(MINUTE);
    expect(finished).toEqual([...INTRO_STEP_IDS]);
    expect(play.told()).toBe(true);
    expect(props.turn.mock.calls.flat()).toEqual(['take', 'back', 'name']);
    expect(props.seal).toHaveBeenCalled();
    expect(scene.invite).toHaveBeenCalledWith(true);
  });

  it('cada línea entra de una mirada, y en dos renglones de un celular', async () => {
    const all = new Set<string>();
    for (const missing of [null, 'Lee tu código']) {
      const { play, lines } = rehearse({ missing });
      await pass(MINUTE);
      expect(play.told()).toBe(true);
      for (const text of lines) all.add(text);
    }
    expect(all.size).toBeGreaterThan(12);
    for (const text of all) {
      expect(text.split(' ').length, text).toBeLessThanOrEqual(12);
      expect(text, text).toMatch(/^[A-ZÁÉÍÓÚÑ¡¿].*[.!?…]$/);
      expect(rowsOf(text, 30), text).toBeLessThanOrEqual(2);
    }
  });

  it('contestarle corta lo que estaba diciendo', async () => {
    const { play, props } = rehearse();
    await pass(300);
    expect(play.reply()?.id).toBe('thread');
    play.choose('thread');
    await pass(50);
    expect(play.line()).toContain('una cosa por vez');
    expect(props.tug).toHaveBeenCalled();
    expect(play.reply()).toBeNull();
  });

  it('el corazón que le das cae en su bandeja, y recién ahí da la vuelta', async () => {
    const { play, props } = rehearse({ from: step('recap') });
    await pass(300);
    expect(props.fall).not.toHaveBeenCalled();
    play.choose('heart');
    await pass(100);
    expect(props.fall).toHaveBeenCalledWith(NOWHERE);
    expect(props.turn).not.toHaveBeenCalled();
    await pass(400);
    expect(props.turn).toHaveBeenCalledWith('take');
    expect(play.slow()).toBe(true);
  });

  it('habla de las tarjetas de «Un minuto» solo con quien las hizo', async () => {
    const [did, didNot] = [rehearse(), rehearse({ didCards: false })];
    await pass(MINUTE);
    const cards = (lines: readonly string[]) => lines.filter((line) => /tarjeta/.test(line));
    expect(cards(did.lines)).toHaveLength(2);
    expect(cards(didNot.lines)).toHaveLength(0);
  });

  it('al golpear la puerta se asoman', async () => {
    const { play, props } = rehearse();
    await pass(300);
    play.onTouch({ who: 'door', at: 0, ...NOWHERE });
    expect(props.peek).toHaveBeenCalledWith(true);
    props.peek.mockClear();
    play.onTouch({ who: 'main', at: 0, ...NOWHERE });
    expect(props.peek).not.toHaveBeenCalled();
  });

  it('en pausa no sigue nada', async () => {
    const { play, scene } = rehearse();
    await pass(500);
    play.pause();
    const said = play.line();
    await pass(MINUTE);
    expect(play.line()).toBe(said);
    expect(scene.pause).toHaveBeenLastCalledWith(true);
    play.resume();
    await pass(12_000);
    expect(play.line()).not.toBe(said);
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

  it('si te salteaste un paso, al final te lo ofrece en lugar del sello', async () => {
    const { play, props } = rehearse({ from: step('recap'), missing: 'Lee tu código' });
    await pass(MINUTE);
    expect(play.line()).toBe('Te falta ver «Lee tu código». ¿Vamos?');
    expect(props.seal).not.toHaveBeenCalled();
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
