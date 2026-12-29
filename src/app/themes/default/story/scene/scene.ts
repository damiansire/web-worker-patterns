import gsap from 'gsap';
import { DOORSTEP, DOOR_X, LIGHT_Y, MAIN_AT, SCENE_SVG, WORKER_AT } from './scene.art';
import { Balls, createBalls } from './scene.balls';
import { Body, createBody } from './scene.body';
import { Answer, ANSWER_W, Box, boxSize, drawAnswer, drawBox, LOCK_Y } from './scene.box';
import { createScissors, cutLines, cutWidth, Strips, stripsShape } from './scene.cut';
import { Call, createIdle } from './scene.idle';
import {
  clamp,
  HAND_X,
  MAX_STEP,
  Point,
  seeded,
  spring,
  Spring,
  stepSprings,
} from './scene.physics';
import {
  CARRY_X,
  carrying,
  carryY,
  GIVE,
  POINT,
  Pose,
  REST,
  TAKE,
  Waiting,
  WAITING,
} from './scene.poses';
import { labelScale, SetName, SETS } from './scene.sets';
import { svgEl as el } from './scene.svg';
import { createTray, Tray } from './scene.tray';

/**
 * Escena de la historia: `main` (el hilo principal) hace malabares con tus
 * toques. Tres capas que no se pisan (ver la skill de animación vectorial):
 *  - vida: respiración, parpadeo, malabar; se pausa fuera de pantalla;
 *  - toque: resortes que suman velocidad (tocar, arrastrar, soltar);
 *  - reacción: los gags guionados con GSAP (el cálculo cae, el worker ataja).
 *
 * La escena NO calcula nada: el componente corre el cálculo real (en el main o
 * en un worker) y le avisa. Cuando el cálculo va en el main, la escena queda
 * quieta de verdad porque vive en ese hilo.
 *
 * Busy is not frozen: with the box on his head main stays in color, looking at it. What gets
 * iced is the page (`.pp-iced`), and that is up to whoever uses the scene.
 */
/**
 * Lo que pasa en la escena y se puede oír. La escena solo avisa; quien quiera
 * sonido (la pantalla de nivel) decide qué suena.
 */
export type SceneCue =
  | { kind: 'hit'; force: number }
  | { kind: 'poke'; who: Who; angry: boolean }
  /** He takes a touch that waited: which one, from 0. */
  | { kind: 'take'; n: number }
  | {
      kind:
        | 'twinkle'
        | 'lamp'
        | 'lift'
        /** He has the box, and everything is coming to rest. */
        | 'hold'
        | 'fall'
        | 'knock'
        | 'door'
        | 'catch'
        | 'deliver'
        | 'fumble'
        | 'cheer'
        /** The scissors close, or bounce off a padlock. */
        | 'snip'
        | 'clank'
        /** One more piece of the box is done. */
        | 'piece';
    };

export interface Scene {
  /**
   * A box hangs from the ceiling over main, with its foot at `y`, and waits there. If one was
   * already hanging it changes in place: it can grow, or go up and down.
   */
  hang(load: Load, options?: { y?: number }): void;
  /**
   * The box falls on main (from its cord, if it was hanging) and he holds it up, on his head.
   * Resolves with everything already still: the real work can start.
   */
  dropOnMain(load?: Load): Promise<void>;
  /** The real work is over: main puts the box down, done. Resolves when it is on the floor. */
  thaw(): Promise<void>;
  /** The scissors wait by the box that hangs, or go away. */
  scissors(on: boolean): void;
  /**
   * They cut the box that hangs in that many strips. A locked one can't be: they bounce off it.
   * From here on main puts it down a piece at a time (`piece`), and sees to you in between.
   */
  cut(pieces: number): Promise<void>;
  /** This many pieces are done. Drawn right away: the next one is about to start. */
  piece(done: number): void;
  /**
   * El worker entra (si no estaba) y ataja el trabajo. Resuelve cuando lo tiene. With the first one
   * at something else already, `other` looks out of the door and gets it right there.
   */
  handToWorker(load?: Load, to?: Helper): Promise<void>;
  /** The worker is done: the box turns into its answer, and he hands it over to main in a letter. */
  deliver(answer: Answer, from?: Helper): Promise<void>;
  /** El worker falló: suelta el bloque. */
  fumble(who?: Helper): Promise<void>;
  /** El worker entra por la puerta sin nada en las manos. */
  workerEnter(): Promise<void>;
  /** He goes back through the door: `terminate()`. */
  workerLeave(): Promise<void>;
  /** The door calls for a knock, or stops calling. */
  invite(on: boolean): void;
  /** Main knocks on the door. */
  knock(): void;
  /** Where main keeps what came while he was busy. */
  tray: Tray;
  /** Whoever did the job jumps for joy; when a level is over, all the ones in the room. */
  celebrate(who?: Who | 'all'): void;
  /** Stops the scene where it is, or lets it go on. */
  pause(on: boolean): void;
  /** Back to the start: nobody has a box, the worker is out and the tray is put away. */
  reset(): void;
  /** De coordenadas de pantalla a las de la escena (viewBox). */
  toScene(clientX: number, clientY: number): { x: number; y: number };
  /** De la escena a píxeles dentro del contenedor (para ubicar HTML sin escalarlo). */
  toScreen(x: number, y: number): { x: number; y: number };
  /** Avisa cada vez que cambia el encuadre (tamaño, `frame` o el viaje de la cámara). */
  onView(listener: () => void): void;
  /** The same as a touch on them, for whoever uses the keyboard. */
  touch(who: Who, at: number): void;
  /**
   * It is your turn: main waits for you that way whenever his hands are free, and if it takes long
   * he passes the time (`scene.idle.ts`). `missing` is where what he waits for is, if it isn't
   * the box that hangs or the door that calls. With null, he doesn't wait any more.
   */
  listen(how: Waiting | null, missing?: Point): void;
  /** It has been your turn for long: while he waits, main calls you. */
  callYou(how: Call): void;
  /** Something of the page was pressed, at `from`: main sees to it, if he can. */
  attend(from: Point): void;
  /** Somebody who isn't in the drawing is talking from there: main looks at them. */
  look(at: Point | null): void;
  /**
   * Main shows something that isn't in the drawing: he looks there, with his arm up for as long as
   * he has nothing in his hands. With null he is done.
   */
  point(at: Point | null): void;
  /** Something fell hard on the room, there: dust comes out from under it, and main looks at it. */
  thud(at: Point): void;
  /** Something was touched. It also comes for the touches main can't answer yet. */
  onTouch(listener: (touch: SceneTouch) => void): void;
  /** The touches that waited for main, as balls. */
  balls: Balls;
  /** Avisa de cada golpe, toque y momento de la escena (para el sonido). */
  onCue(listener: (cue: SceneCue) => void): void;
  /**
   * Encuadra la escena en su contenedor: lo importante (el `content` de su set) entra
   * entero en el hueco que dejan libre los bordes (`insets`, en px) y la sala sigue
   * hasta los bordes. Se recalcula al cambiar el tamaño.
   */
  frame(insets: FrameInsets, options?: { set?: SetName }): void;
  /** Something is about to come in at its side, or to leave: the camera travels to the new size. */
  travel(): void;
  destroy(): void;
}

export interface SceneOptions {
  /**
   * What main juggles while he is free: some balls of his own and your touches (by default), only
   * `touches`, or nothing.
   */
  juggles?: boolean | 'touches';
  /** The worker is already in his place when the scene opens. */
  workerIn?: boolean;
  /** What main says goes right over his crown: he doesn't throw it. */
  talksAbove?: boolean;
}

export type { Call } from './scene.idle';
export type { Waiting } from './scene.poses';
export type Who = 'main' | 'worker';
/** The worker of the scene, or one more. */
export type Helper = 'worker' | 'other';
export interface SceneTouch {
  /** The box, only while it hangs. */
  who: Who | 'door' | 'box';
  /** `event.timeStamp`: when it was done, not when main got to it. */
  at: number;
  /** In units of the drawing. */
  x: number;
  y: number;
}
export interface FrameInsets {
  top: number;
  bottom: number;
  /** Extra wall at each side of the content, in units of the drawing: the bubbles go there. */
  wallLeft?: number;
  wallRight?: number;
}
/** Las dos líneas del bloque que cae. */
export type BlockLabel = readonly [string, string];
/** What falls: a box with its drawing, or just two lines on it. */
export type Load = Box | BlockLabel;

const GRAVITY = 2400;
const FLOOR_Y = MAIN_AT.y;
const HAND_Y = -60; // altura de las manos de main sobre sus pies
/** Hanging, its foot is right above the crown. */
const BLOCK_HANGING = MAIN_AT.y - 286;
/** Where the letter is when the worker holds it out, from his feet. */
const GIVES = { x: -172, y: -58 };
/** What he walks with the first one, before the window of the page would cover him. */
const WALK = 56;
/** How long the answer stays up, to be read. */
const SHOWN_S = 0.65;
/** Slower than this (units or degrees per second), a spring looks still. */
const STILL = 1.5;
/** How fast main leaves the floor when he is happy, and how much of it is left for one more jump. */
const JUMP = 760;
const REBOUND = 0.6;
/** After this long showing something he looks at you again. His arm goes on saying where it is. */
const POINTS_S = 1.8;
/** And after this long looking at what fell. */
const STARES_S = 1.4;

const POKE_HEAD = ['¡ey!', '¡mi corona!', '¡boing!'];
const POKE_BODY = ['¡jiji!', '¡boing!', '¡cosquillas!'];
/** Many touches in a row. He is answering them, so he can't say he is busy. */
const POKE_ANGRY = ['¡de a uno!', '¡uff!', '¡ya va, ya va!'];
const POKE_WORKER = ['¡a la orden!', '¡boing!', '¡ups!'];
const WORKER_BREATH = { scaleY: 1.03, scaleX: 0.988, duration: 0.9 };
/** How much shorter and wider the weight makes them. */
const SQUAT = 0.12;

/** For the ids of what each scene draws with. */
let scenes = 0;

export function createScene(
  host: HTMLElement,
  calm: boolean,
  { juggles = true, workerIn: startsIn = false, talksAbove = false }: SceneOptions = {},
): Scene {
  host.innerHTML = SCENE_SVG;
  const svg = host.querySelector('svg') as SVGSVGElement;
  const $ = <T extends Element = SVGGElement>(sel: string): T => svg.querySelector(sel) as T;
  const $$ = (sel: string): SVGElement[] => Array.from(svg.querySelectorAll<SVGElement>(sel));
  const cueListeners: ((cue: SceneCue) => void)[] = [];
  const cue = (c: SceneCue) => {
    for (const l of cueListeners) l(c);
  };
  /** Without motion, almost nothing: with zero, GSAP plays the start of a timeline out of order. */
  const dur = (s: number) => (calm ? 0.001 : s);

  const main = {
    lift: $('.jh-main-lift'),
    rig: $('.jh-main-rig'),
    all: $('.jh-main-all'),
    body: $('.jh-main-body'),
    headSpring: $('.jh-main-headspring'),
    head: $('.jh-main-head'),
    armL: $('.jh-main-arm-l'),
    armR: $('.jh-main-arm-r'),
    crown: $('.jh-crown'),
    contact: $('.jh-main-contact'),
    held: $('.jh-main-all .jh-held'),
    heldBox: $('.jh-main-all .jh-held-box'),
    lids: $$('.jh-main-head .jh-eye-lid'),
    pupils: $$('.jh-main-head .jh-pupil'),
    brows: $$('.jh-main-head .jh-brow'),
    mouth: $('.jh-main-head .jh-mouth'),
    mouthO: $('.jh-main-head .jh-mouth-o'),
  };
  /** The parts of a worker, ready to be moved. */
  const partsOf = (pose: SVGGElement) => {
    const one = (cls: string) => pose.querySelector(cls) as SVGGElement;
    const all = (cls: string) => Array.from(pose.querySelectorAll<SVGElement>(cls));
    const parts = {
      pose,
      contact: one('.jh-worker-contact'),
      lift: one('.jh-worker-lift'),
      rig: one('.jh-worker-rig'),
      all: one('.jh-worker-all'),
      body: one('.jh-worker-body'),
      headSpring: one('.jh-worker-headspring'),
      hat: one('.jh-hat'),
      held: one('.jh-held'),
      heldBox: one('.jh-held-box'),
      answer: one('.jh-answer'),
      lids: all('.jh-eye-lid'),
      pupils: all('.jh-pupil'),
      brows: all('.jh-brow'),
      mouth: one('.jh-mouth'),
    };
    gsap.set([parts.rig, parts.heldBox, parts.answer], { svgOrigin: '0 0' });
    gsap.set([parts.held, parts.answer], { autoAlpha: 0 });
    gsap.set([...parts.lids, ...parts.brows, parts.mouth], { transformOrigin: '50% 50%' });
    return parts;
  };
  // For another one, if he is ever needed: from the drawing, before anybody moves in it.
  const twin = $('.jh-worker-pose').cloneNode(true) as SVGGElement;
  const worker = partsOf($('.jh-worker-pose'));
  let other: typeof worker | null = null;
  const bodies: Record<Who, Body> & { other?: Body } = {
    main: createBody('main', main.all, calm),
    worker: createBody('worker', worker.all, calm),
  };
  const block = $('.jh-block');
  const blockBox = $('.jh-block-box');
  const cord = $('.jh-block-cord');
  const doneMark = $('.jh-done');
  const doneIn = $('.jh-done-in');
  const letter = $('.jh-letter');
  const door = $('.jh-door');
  const doorWrap = $('.jh-door-wrap');
  const lamp = $('.jh-lamp');
  const pool = $<SVGEllipseElement>('.jh-pool');
  const floorShape = $<SVGPathElement>('.jh-floor');
  const fx = $('.jh-fx');
  const fxFloor = $('.jh-fx-floor');
  const fxWall = $('.jh-fx-wall');
  /** What sways when something hits the room: each light, with its beam and its pool on the floor. */
  const lights = (['main', 'worker'] as const).map((who) => ({
    who,
    beam: $(`.jh-beams .jh-light-${who}`).parentElement!,
    pool: $(`.jh-pools .jh-light-${who}`),
  }));

  /** What there is left of the box on main's head, and what is already at his side. */
  const [leftClip, doneClip] = [main.heldBox, blockBox].map((place, i) => {
    const id = `jh-c-pieces-${++scenes}-${i}`;
    const shape = el(el($('defs'), 'clipPath', { id }), 'path');
    return { place, shape, url: `url(#${id})` };
  });
  /** The box is cut like this, or it is whole. */
  let strips: Strips | null = null;

  /** The box there is now: how wide it is, and how much it weighs on whoever has it. */
  let boxW = 0;
  let boxH = 0;
  let locked = false;
  let weight = 1;
  /** A small one, once it is down, doesn't get much smaller. */
  let downScale = 1;
  /** What the box says: the one that falls, and on whoever is about to get it. */
  const label = (load: Load = { words: [] }, { heldBox }: { heldBox: SVGGElement } = main) => {
    const box: Box = 'words' in load ? load : { words: load };
    for (const place of [blockBox, heldBox]) drawBox(place, box);
    const { w, h } = boxSize(box);
    boxW = w;
    boxH = h;
    locked = !!box.locked;
    strips = null;
    for (const { place } of [leftClip, doneClip]) place.removeAttribute('clip-path');
    blockBox.removeAttribute('transform');
    block.classList.remove('is-fixed');
    weight = box.small ? 0.4 : 1;
    downScale = box.small ? 1.5 : 1;
    cord.setAttribute('transform', `translate(0 ${112 - h})`);
    // At its corner; on a small one, further out, so that it can still be read.
    const out = box.small ? 12 : 0;
    doneMark.setAttribute('transform', `translate(${w / 2 - 4 + out} ${8 - h - out})`);
  };

  const starPath = 'M0 -9L2.6 -2.8L9 -2.8L3.8 1.2L5.6 8L0 4L-5.6 8L-3.8 1.2L-9 -2.8L-2.6 -2.8Z';

  // ── Estado ──
  const r = {
    sq: spring(0, 260, 11),
    rot: spring(0, 130, 10),
    skew: spring(0, 200, 10),
    head: spring(0, 170, 9),
    armL: spring(0, 170, 12),
    armR: spring(0, 170, 12),
    crown: spring(0, 80, 5),
    x: spring(0, 60, 11),
    wsq: spring(0, 260, 11),
    wrot: spring(0, 130, 10),
    whead: spring(0, 170, 9),
    hat: spring(0, 90, 6),
    lamp: spring(0, 40, 1.6),
  };
  const springs: Spring[] = Object.values(r);

  let wind = 0.1;
  let windTarget = 0.1;
  let windDir = 1;
  let windUntil = 0;
  let heat = 0;
  let alto = 0;
  let vy = 0;
  /** When he lands, he jumps once more. */
  let bounces = false;
  /** Where the worker and the door are: it depends on the set (see `frame`). */
  let set = SETS.home;
  let workerIn = startsIn;
  let workerBusy = false;
  /** He already walked to main with an answer: from the second one on, he hands it from his place. */
  let walked = false;
  /** Main waits for you, that way, and for something that is there. */
  let listening: Waiting | null = null;
  let missing: Point | null = null;
  /** There is a letter on its way to him. */
  let taking = false;
  /** He is showing where something is. */
  let pointing = false;
  /** With something on his head, how he holds it. */
  let carries: Pose | null = null;
  let posed: Pose = REST.main;
  /** The box: just got to him, or being worked on. Whole, he doesn't answer; in pieces, he does. */
  let busy: false | 'catching' | 'working' | 'pieces' = false;
  /** Everything is coming to rest before the page blocks: see `still`. */
  let settling = false;
  let faceLocked = 0;
  let pointer: { x: number; y: number; at: number } | null = null;
  let lookAt: { x: number; y: number } | null = null;
  let listensTo: Point | null = null;
  let workerLookAt: { x: number; y: number } | null = null;
  let reaction: gsap.core.Timeline | null = null;
  let workerTl: gsap.core.Timeline | null = null;
  let jitter: gsap.core.Tween | null = null;
  let sparkCall: gsap.core.Tween | null = null;
  let drag: { id: number; x0: number; y0: number; active: boolean } | null = null;
  let lastNow = performance.now();
  // Las animaciones sueltas no se guardan: al desmontar se matan todas las de la
  // escena de una vez (ver destroy). Así una escena que vive horas no acumula nada.
  const add = <T>(make: () => T): T => make();
  let blinkCall: gsap.core.Tween | null = null;
  let blinking: gsap.core.Timeline | null = null;

  /** The light is on the worker too: he is coming in, or he has a box. */
  const workerActs = (on: boolean) => svg.classList.toggle('jh-worker-acts', on);
  const workerIsBusy = (on: boolean) => {
    workerBusy = on;
    workerActs(on);
  };

  gsap.set(worker.pose, { autoAlpha: startsIn ? 1 : 0 });
  // El origen (los pies del bloque) se fija UNA vez: volver a pasarle svgOrigin a
  // un elemento ya movido hace que GSAP lo "compense" y lo corra de lugar.
  gsap.set([block, letter], { autoAlpha: 0, svgOrigin: '0 0' });
  gsap.set(door, { svgOrigin: '1014 194' });
  gsap.set([main.held, cord, doneMark], { autoAlpha: 0 });
  gsap.set([...main.lids, ...main.brows, main.mouth], { transformOrigin: '50% 50%' });
  label();

  const mainX = () => MAIN_AT.x + r.x.x;
  /**
   * Desde dónde cae el bloque: arriba de lo que se ve. En una pantalla alta y
   * angosta la sala sigue mucho hacia arriba; desde un punto fijo, el bloque
   * aparecía de la nada en medio de la pared.
   */
  const skyY = () => Math.min(-6, svg.viewBox.baseVal.y - 120);
  const handsCenter = () => ({ x: mainX() + 2, y: FLOOR_Y + HAND_Y - alto });
  /** Whatever comes for him goes to this hand: in the middle is the sign with his name. */
  const rightHand = () => ({ x: handsCenter().x + HAND_X, y: handsCenter().y });
  const tray = createTray($('.jh-tray'), calm, rightHand);
  const balls = createBalls({ front: $('.jh-balls'), back: $('.jh-balls-back') }, handsCenter, {
    calm,
    his: juggles === true,
    onTake: (n) => cue({ kind: 'take', n }),
    onHand: (hand) => (r[hand === 'left' ? 'armL' : 'armR'].v -= 130),
    onDone: (at) => sparks(at.x, at.y, fx, 3),
  });

  // ── Vida ──
  const breathes = (body: SVGGElement, breath: gsap.TweenVars) =>
    gsap.to(body, { ...breath, svgOrigin: '0 0', ease: 'sine.inOut', yoyo: true, repeat: -1 });
  if (!calm) {
    breathes(main.body, { scaleY: 1.022, scaleX: 0.99, duration: 1.1 });
    breathes(worker.body, WORKER_BREATH);
    const blink = () => {
      const lids = [...(faceLocked ? [] : main.lids), ...(workerBusy ? [] : worker.lids)];
      // Not while main is busy: the page could block with the worker's eyes closed.
      if (lids.length && (!busy || busy === 'pieces')) {
        blinking = add(() =>
          gsap
            .timeline()
            .to(lids, { scaleY: 0.08, duration: 0.05, ease: 'power1.in' })
            .to(lids, { scaleY: 1, duration: 0.08, ease: 'power1.out' }, '+=0.04'),
        );
      }
      blinkCall = gsap.delayedCall(1.6 + seeded(performance.now()) * 3.4, blink);
    };
    blinkCall = gsap.delayedCall(1.2, blink);
  }

  // ── Partículas y textos (con tope de elementos) ──
  const trim = (layer: Element, max = 50) => {
    while (layer.childElementCount > max) layer.firstElementChild?.remove();
  };
  // Con `key`, un texto nuevo reemplaza al anterior del mismo personaje: así los
  // clics rápidos no apilan globos uno encima del otro.
  const lastPop = new Map<string, SVGTextElement>();
  const pop = (x: number, y: number, text: string, cls = '', key?: string, stay = 0.7) => {
    const t = el(fx, 'text', { class: `jh-pop ${cls}`, x, y, 'text-anchor': 'middle' });
    t.textContent = text;
    // A long one at the side of the room would be cut by the edge.
    const { content } = set;
    const half = t.getComputedTextLength() / 2 + 8;
    t.setAttribute(
      'x',
      String(Math.max(content.x + half, Math.min(x, content.x + content.w - half))),
    );
    trim(fx);
    if (key) {
      const prev = lastPop.get(key);
      if (prev) {
        gsap.killTweensOf(prev);
        gsap.to(prev, { opacity: 0, duration: dur(0.08), onComplete: () => prev.remove() });
      }
      lastPop.set(key, t);
    }
    add(() =>
      gsap
        .timeline({ onComplete: () => t.remove() })
        .fromTo(
          t,
          { opacity: 0, y: calm ? 0 : 20, scale: 0.7, transformOrigin: '50% 50%' },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: dur(Math.min(stay, 0.26)),
            ease: 'back.out(2.2)',
          },
        )
        .to(
          t,
          { opacity: 0, y: calm ? 0 : -34, duration: dur(Math.min(stay, 0.5)), ease: 'power1.in' },
          `+=${stay}`,
        ),
    );
  };
  const dust = (x: number, y: number, n = 7, spread = 70) => {
    if (calm) return;
    for (let i = 0; i < n; i++) {
      const s = seeded(x + i * 7.3 + performance.now());
      const c = el(fxFloor, 'circle', { class: 'jh-dust', cx: x, cy: y - 6, r: 9 + s * 10 });
      add(() =>
        gsap.to(c, {
          attr: { cx: x + (i / (n - 1) - 0.5) * spread * 2, cy: y - 20 - s * 30, r: 2 },
          opacity: 0,
          duration: 0.6 + s * 0.4,
          ease: 'power2.out',
          onComplete: () => c.remove(),
        }),
      );
    }
    trim(fxFloor, 60);
  };
  const sparks = (x: number, y: number, layer = fxWall, n = 6) => {
    if (calm) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + seeded(x + i) * 0.6;
      const s = el(layer, 'path', { class: 'jh-spark', d: starPath });
      add(() =>
        gsap.fromTo(
          s,
          { x, y, scale: 0.4, opacity: 1, transformOrigin: '50% 50%' },
          {
            x: x + Math.cos(a) * 46,
            y: y + Math.sin(a) * 46 + 10,
            scale: 0.9,
            rotation: 90,
            opacity: 0,
            duration: 0.55,
            ease: 'power2.out',
            onComplete: () => s.remove(),
          },
        ),
      );
    }
    trim(layer, 60);
  };
  const ripple = (x: number, y: number) => {
    if (calm) return;
    const e = el(fxFloor, 'ellipse', { class: 'jh-ring', cx: x, cy: y, rx: 6, ry: 2 });
    add(() =>
      gsap.to(e, {
        attr: { rx: 90, ry: 14 },
        opacity: 0,
        duration: 0.7,
        ease: 'power2.out',
        onComplete: () => e.remove(),
      }),
    );
  };

  // ── Impacto: todo golpe pasa por acá ──
  const gust = (f: number, dir: number) => {
    windTarget = Math.max(windTarget, f);
    windDir = dir;
    windUntil = performance.now() + 650;
  };
  const impacto = (x: number, y: number, f: number) => {
    cue({ kind: 'hit', force: f });
    if (calm) return;
    const dx = mainX() - x;
    const d = Math.hypot(dx, FLOOR_Y - 120 - y);
    const near = clamp(1 - d / 900, 0.1, 1);
    const s = dx >= 0 ? 1 : -1;
    r.rot.v += s * f * near * 150;
    r.skew.v += -s * f * near * 50;
    r.sq.v = Math.min(r.sq.v + f * near * 3.5, 6.5);
    r.head.v += s * f * near * 120;
    if (workerIn) {
      const wdx = set.worker - x;
      const wnear = clamp(1 - Math.hypot(wdx, FLOOR_Y - 90 - y) / 900, 0.1, 1);
      const ws = wdx >= 0 ? 1 : -1;
      r.wrot.v += ws * f * wnear * 150;
      r.wsq.v = Math.min(r.wsq.v + f * wnear * 3.5, 6.5);
      r.whead.v += ws * f * wnear * 120;
    }
    r.lamp.v += (x < 470 ? 1 : -1) * f * 14;
    gust(0.25 + f * 0.5, s);
  };

  // ── Reposo: antes de cada reacción, todo a su pose ──
  const mouthNormal = () => {
    gsap.to(main.mouth, {
      opacity: 1,
      scaleX: 1,
      scaleY: 1,
      duration: dur(0.1),
      overwrite: 'auto',
    });
    gsap.to(main.mouthO, { attr: { ry: 0.1 }, duration: dur(0.12), overwrite: 'auto' });
  };
  /**
   * One more worker. He is drawn like the first one, but for the color of his helmet, and he works
   * at the door: there is no room for two of them in front of it.
   */
  const another = () => {
    if (other) return other;
    twin.classList.replace('jh-worker-pose', 'jh-other');
    worker.pose.before(twin);
    other = partsOf(twin);
    bodies.other = createBody('worker', other.all, calm);
    gsap.set(twin, { autoAlpha: 0 });
    if (!calm) breathes(other.body, WORKER_BREATH);
    furnish();
    return other;
  };
  const helper = (who: Helper) => (who === 'other' ? another() : worker);
  /** What someone has on his head is a part of him, and it is drawn there. */
  const hold = (who: Who | Helper, on: boolean) => {
    if (on) gsap.set(block, { autoAlpha: 0 });
    if (who === 'main') {
      gsap.set(main.held, { autoAlpha: on ? 1 : 0 });
      carries = on ? carrying('main', boxW, weight) : null;
      poseMain();
      return;
    }
    const { held, heldBox, answer } = helper(who);
    gsap.set(held, { autoAlpha: on ? 1 : 0 });
    gsap.set(heldBox, { autoAlpha: 1, scale: 1 });
    gsap.set(answer, { autoAlpha: 0 });
    bodies[who]?.pose(on ? carrying('worker', boxW, weight) : REST.worker);
  };
  /** Where his feet are, and how big he is seen from here. */
  const placeOf = (who: Who | Helper) => {
    if (who === 'other') return { x: set.other, y: FLOOR_Y + DOORSTEP.y, k: DOORSTEP.scale };
    return { x: who === 'main' ? mainX() : set.worker, y: FLOOR_Y, k: 1 };
  };
  /** Where the foot of a box on someone's head is: when it lands (0), or with him bent under it. */
  const overHead = (who: Who | Helper, squat: number): Point => {
    const { x, y, k } = placeOf(who);
    const high = carryY(who === 'main' ? 'main' : 'worker', squat) * (1 - SQUAT * squat);
    return { x: x + CARRY_X * k, y: y + high * k };
  };
  const landsOn = (who: Who | Helper): Point => overHead(who, 0);
  /** And where it is now that he has it. */
  const carriedBy = (who: Who | Helper): Point => overHead(who, bodies[who]?.now.squat ?? 0);
  /**
   * Main's hands do one thing at a time: a box, your touches, a letter, what he shows you and, with
   * none of that, his ear.
   */
  const handsOfMain = (): Pose => {
    if (carries) return carries;
    if (drag?.active || alto || !balls.quiet()) return REST.main;
    if (taking) return TAKE;
    if (pointing) return POINT;
    return listening && !busy ? (idle.now.pose ?? WAITING[listening]) : REST.main;
  };
  const poseMain = () => {
    const next = handsOfMain();
    if (next === posed) return;
    posed = next;
    bodies.main.pose(next);
  };
  /** What he does if you take long. */
  const idle = createIdle({
    face: main,
    fx,
    calm,
    throws: !talksAbove,
    fist: {
      hand: main.armL.querySelector('circle')!,
      at: () => {
        const { x, y } = bodies.main.hand('l');
        return { x: mainX() + x, y: FLOOR_Y + y };
      },
    },
    waiting: () => (listening ? WAITING[listening] : REST.main),
    missing: () => {
      if (missing) return missing;
      if (hanging !== null) return { x: MAIN_AT.x, y: hanging - boxH / 2 };
      return doorWrap.classList.contains('is-inviting') ? { x: set.door, y: 312 } : null;
    },
    hangs: () => hanging !== null,
    loaded: () => busy === 'working',
    squash: (force) => (r.sq.v = Math.min(r.sq.v + force, 6.5)),
    bump: () => {
      if (hanging === null) return;
      gsap.fromTo(
        block,
        { y: hanging },
        { y: hanging - 7, duration: 0.08, yoyo: true, repeat: 1, ease: 'power1.out' },
      );
      r.crown.v += 120;
    },
    heave: (up) => {
      if (!carries) return;
      carries = carrying('main', boxW, weight * (up ? 0.72 : 1));
      poseMain();
    },
    knocked: () => cue({ kind: 'knock' }),
  });
  /** With the box in pieces, he looks at his tray for a moment and goes on. */
  let glance: gsap.core.Tween | null = null;
  const alReposo = () => {
    idle.stop();
    reaction?.kill();
    glance?.kill();
    reaction = glance = null;
    faceLocked = 0;
    lookAt = null;
    busy = settling = taking = false;
    hold('main', false);
    gsap.set(doneMark, { autoAlpha: 0 });
    add(() => {
      gsap.to(main.rig, { x: 0, y: 0, duration: dur(0.2), overwrite: 'auto' });
      // La cara, de golpe: la reacción que viene anima cejas y boca desde su
      // primer cuadro, y un tween "a reposo" todavía vivo escribía después del
      // suyo (la cara de sorpresa se deshacía antes del congelamiento).
      const face = [...main.lids, ...main.brows, main.mouth, main.mouthO];
      gsap.killTweensOf(face);
      gsap.set(main.lids, { scaleY: 1 });
      gsap.set(main.brows, { rotation: 0, y: 0 });
      gsap.set(main.mouth, { opacity: 1, scaleX: 1, scaleY: 1 });
      gsap.set(main.mouthO, { attr: { ry: 0.1 } });
    });
  };

  // ── Toques ──
  const toSvg = (e: PointerEvent) =>
    new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());

  const pokeMain = (p: DOMPoint) => {
    idle.stop();
    const lx = p.x - mainX();
    const ly = p.y - (FLOOR_Y - alto);
    heat += 1;
    const side = clamp(lx / 110, -1, 1);
    if (!calm) {
      // Con tope: los toques hechos durante un congelamiento llegan todos juntos
      // al soltarse main, y sin tope lo daban vuelta.
      const push = (s: Spring, v: number, max: number) => {
        s.v = clamp(s.v + v, -max, max);
      };
      push(r.rot, side * 170 + (seeded(performance.now()) - 0.5) * 60, 420);
      push(r.skew, side * -70, 180);
      r.sq.v = Math.min(r.sq.v + (ly < -130 ? 5.5 : 4), 5.5);
      push(r.head, side * 260, 620);
      push(r.crown, side * 320, 760);
      if (!juggles) sparks(p.x, p.y, fx, 4);
    }
    cue({ kind: 'poke', who: 'main', angry: heat >= 4 });
    if (juggles) {
      balls.toss(p); // that is his answer
    } else {
      const words = heat >= 4 ? POKE_ANGRY : ly < -130 ? POKE_HEAD : POKE_BODY;
      // Over the head: on the body, the words covered his face.
      pop(
        clamp(p.x, mainX() - 90, mainX() + 90),
        Math.min(p.y - 30, FLOOR_Y - alto - 262),
        words[Math.floor(seeded(performance.now()) * words.length)],
        '',
        'main',
      );
    }
    if (heat >= 4 && !faceLocked) {
      add(() =>
        gsap
          .timeline()
          .to(main.brows[0], { rotation: 18, y: 4, duration: dur(0.12), overwrite: 'auto' })
          .to(main.brows[1], { rotation: -18, y: 4, duration: dur(0.12), overwrite: 'auto' }, '<')
          .to(main.brows, { rotation: 0, y: 0, duration: dur(0.4) }, '+=1.1'),
      );
    }
  };
  /** Touched while the box comes down on him: he can still answer, and it shows. */
  const gasp = (p: DOMPoint) => {
    if (juggles) balls.toss(p);
    else pop(mainX(), FLOOR_Y - 262, '¡uf!', '', 'main');
  };
  const attend = (from: Point) => {
    if (busy === 'working') return;
    if (!calm) r.sq.v = Math.min(r.sq.v + 2.5, 5.5);
    cue({ kind: 'poke', who: 'main', angry: false });
    // With his hands taken there is nothing to toss: it gets stamped at his tray.
    if (busy !== 'pieces') {
      balls.toss(from);
      return;
    }
    lookAt = { x: set.tray.x, y: set.tray.y - 40 };
    glance?.kill();
    glance = gsap.delayedCall(0.3, () => (lookAt = null));
  };
  const pokeWorker = (p: DOMPoint) => {
    const lx = p.x - set.worker;
    const side = clamp(lx / 80, -1, 1);
    cue({ kind: 'poke', who: 'worker', angry: false });
    if (!calm) {
      r.wrot.v += side * 170;
      r.wsq.v = Math.min(r.wsq.v + 5, 6.5);
      r.whead.v += side * 240;
      r.hat.v += side * 300;
      sparks(p.x, p.y, fx, 4);
    }
    pop(
      set.worker,
      Math.min(p.y - 26, FLOOR_Y - 206),
      POKE_WORKER[Math.floor(seeded(performance.now()) * POKE_WORKER.length)],
      '',
      'worker',
    );
  };
  let knockedAt = -Infinity;
  const knock = () => {
    // By hand and by the level at the same time, it is one knock.
    if (performance.now() - knockedAt < 300) return;
    knockedAt = performance.now();
    cue({ kind: 'knock' });
    pop(set.door, 116, '¡toc, toc!', '', 'door');
    if (!calm) {
      gsap.fromTo(
        doorWrap,
        { x: 0 },
        { x: 4, duration: 0.05, yoyo: true, repeat: 5, ease: 'sine.inOut' },
      );
    }
  };

  const answerBusy = (p: DOMPoint) => {
    if (busy === 'catching') gasp(p);
    else if (busy === 'pieces') attend(p);
  };

  const touchListeners: ((touch: SceneTouch) => void)[] = [];
  const touch = (who: Who, at: number) => {
    const isMain = who === 'main';
    const p = new DOMPoint(isMain ? mainX() : set.worker, FLOOR_Y - alto - (isMain ? 84 : 60));
    for (const l of touchListeners) l({ who, at, x: p.x, y: p.y });
    if (!isMain) pokeWorker(p);
    else if (!busy) pokeMain(p);
    else answerBusy(p);
  };
  const onDown = (e: PointerEvent) => {
    const p = toSvg(e);
    pointer = { x: p.x, y: p.y, at: performance.now() };
    const target = e.target as Element;
    const touched = (who: SceneTouch['who']) => {
      for (const l of touchListeners) l({ who, at: e.timeStamp, x: p.x, y: p.y });
    };
    if (target.closest('.jh-main-pose')) {
      touched('main');
      if (busy) {
        answerBusy(p);
        return;
      }
      pokeMain(p);
      // Solo el botón principal arrastra: el derecho abre el menú del navegador
      // y se traga el `pointerup`.
      if (!calm && e.button === 0) {
        drag = { id: e.pointerId, x0: p.x, y0: p.y, active: false };
        svg.setPointerCapture(e.pointerId);
      }
      return;
    }
    if (target.closest('.jh-worker-pose')) {
      touched('worker');
      pokeWorker(p);
      return;
    }
    if (target.closest('.jh-door-wrap')) {
      knock();
      touched('door');
      return;
    }
    if (hanging !== null && target.closest('.jh-block')) {
      touched('box');
      return;
    }
    if (target.closest('.jh-lamp')) {
      r.lamp.v += (p.x < 470 ? 1 : -1) * 60;
      cue({ kind: 'lamp' });
      sparks(p.x, p.y, fx, 5);
      return;
    }
    if (floorShape.isPointInFill(new DOMPoint(p.x, p.y))) {
      dust(p.x, p.y + 10, 6, 50);
      ripple(p.x, p.y + 6);
      impacto(p.x, p.y, 0.45);
    } else {
      sparks(p.x, p.y);
      cue({ kind: 'twinkle' });
      impacto(p.x, p.y, 0.3);
    }
  };
  const onMove = (e: PointerEvent) => {
    const p = toSvg(e);
    pointer = { x: p.x, y: p.y, at: performance.now() };
    if (!drag || drag.id !== e.pointerId) return;
    // Se soltó el botón fuera de la ventana y el `pointerup` no llegó.
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      onUp(e);
      return;
    }
    const dx = p.x - drag.x0;
    const dy = p.y - drag.y0;
    const d = Math.hypot(dx, dy);
    if (!drag.active && d > 24) {
      drag.active = true;
      cue({ kind: 'lift' });
      pop(mainX(), FLOOR_Y - 300, '¡eh, bajame!');
    }
    if (!drag.active) return;
    r.x.t = clamp(dx, -300, 300);
    r.rot.t = clamp(dx * 0.05, -24, 24);
    r.sq.t = -clamp(d / 1400, 0, 0.2);
    alto = clamp(-dy, 0, 200);
    vy = 0;
  };
  const onUp = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return;
    if (drag.active) {
      r.x.t = 0;
      r.rot.t = 0;
      r.sq.t = 0;
      r.sq.v += 7;
    }
    drag = null;
  };
  const onLeave = () => {
    pointer = null;
  };
  // En el celular, arrastrar a main no tiene que mover la página (el resto sí).
  const mainPose = $('.jh-main-pose');
  const noScroll = (e: TouchEvent) => {
    if (!calm) e.preventDefault();
  };
  mainPose.addEventListener('touchstart', noScroll, { passive: false });
  svg.addEventListener('pointerdown', onDown);
  svg.addEventListener('pointermove', onMove);
  svg.addEventListener('pointerup', onUp);
  svg.addEventListener('pointercancel', onUp);
  svg.addEventListener('lostpointercapture', onUp);
  svg.addEventListener('pointerleave', onLeave);

  // ── Cada cuadro ──
  const gaze = (
    pupils: SVGElement[],
    eyes: { x: number; y: number },
    target: { x: number; y: number } | null,
    limit: number,
  ) => {
    let ox = 0;
    let oy = 0;
    if (target) {
      const dx = target.x - eyes.x;
      const dy = target.y - eyes.y;
      const len = Math.hypot(dx, dy) || 1;
      const m = Math.min(limit, len / 30);
      ox = (dx / len) * m;
      oy = (dy / len) * m;
    }
    for (const p of pupils)
      p.setAttribute('transform', `translate(${ox.toFixed(2)} ${oy.toFixed(2)})`);
  };

  let swayed = NaN;
  /** Everything that is light moves `by` that much where it touches the floor. */
  const sway = (by: number) => {
    // At rest, almost always: it is a lot to paint again for nothing.
    if (Math.abs(by - swayed) < 0.05) return;
    swayed = by;
    pool.setAttribute('cx', (MAIN_AT.x + by).toFixed(1));
    const angle = ((-Math.atan2(by, FLOOR_Y - LIGHT_Y) * 180) / Math.PI).toFixed(3);
    for (const light of lights) {
      const x = light.who === 'main' ? MAIN_AT.x : set.worker;
      light.beam.setAttribute('transform', `translate(${x} 0) rotate(${angle} 0 ${LIGHT_Y})`);
      light.pool.setAttribute('cx', (x + by).toFixed(1));
    }
  };

  /** On his head, and hard: whoever is under it gets squashed, the box doesn't. */
  const placeHeld = (held: SVGGElement, y: number, [sx, sy]: readonly [number, number]) =>
    held.setAttribute(
      'transform',
      `translate(${CARRY_X} ${y.toFixed(2)}) scale(${(1 / sx).toFixed(4)} ${(1 / sy).toFixed(4)})`,
    );
  /** A worker as his pose says, with what moves him besides: his springs. */
  const dress = (
    him: typeof worker,
    { squat, lean }: Body['now'],
    { sq, rot, head, hat } = { sq: 0, rot: 0, head: 0, hat: 0 },
  ) => {
    const low = clamp(sq, -0.3, 0.3) + SQUAT * squat;
    const size = [1 + low * 0.82, 1 - low] as const;
    him.all.setAttribute(
      'transform',
      `rotate(${(rot + lean).toFixed(2)}) scale(${size[0].toFixed(4)} ${size[1].toFixed(4)})`,
    );
    him.headSpring.setAttribute('transform', `rotate(${head.toFixed(2)} 0 40)`);
    // And his hat goes down to his eyes.
    him.hat.setAttribute(
      'transform',
      `translate(0 ${(14 * squat).toFixed(2)}) rotate(${(hat * (1 - 0.8 * squat)).toFixed(2)} 0 8)`,
    );
    placeHeld(him.held, carryY('worker', squat), size);
  };

  const tick = () => {
    const now = performance.now();
    const dt = Math.min((now - lastNow) / 1000, MAX_STEP);
    lastNow = now;
    heat = Math.max(0, heat - dt * 0.45);

    if (!calm) {
      if (now > windUntil) windTarget = 0.1;
      wind += (windTarget - wind) * Math.min(1, dt * (windTarget > wind ? 6 : 1.1));
      r.lamp.t = (wind - 0.1) * windDir * 4;

      // Los accesorios siguen la velocidad del cuerpo, no su posición.
      r.crown.t = clamp(-r.rot.v * 0.14 - r.sq.v * 2, -40, 40);
      r.head.t = clamp(-r.rot.x * 0.35, -14, 14);
      r.hat.t = clamp(-r.wrot.v * 0.14 - r.wsq.v * 2, -36, 36);
      r.whead.t = clamp(-r.wrot.x * 0.35, -14, 14);
      if (!faceLocked) {
        r.armL.t = 0;
        r.armR.t = 0;
      }

      // Arrastre y vuelo.
      if (!drag?.active && alto > 0) {
        vy -= GRAVITY * dt;
        alto += vy * dt;
        r.sq.t = -clamp(Math.abs(vy) / 9000, 0, 0.12);
        if (alto <= 0) {
          const hit = Math.abs(vy);
          alto = 0;
          vy = 0;
          r.sq.t = 0;
          r.sq.v += Math.min(9, hit / 115);
          if (hit > 260) {
            impacto(mainX(), FLOOR_Y, 0.8);
            dust(mainX(), FLOOR_Y, 9, 90);
          }
          if (bounces) {
            bounces = false;
            jump(JUMP * REBOUND);
          }
        }
      }
      stepSprings(springs, dt);
      if (settling) {
        const k = Math.exp(-dt * 24);
        for (const s of springs) {
          s.v *= k;
          s.x = s.t + (s.x - s.t) * k;
        }
      }
    }

    const waits = listening && !drag && !alto && !taking && !reaction?.isActive();
    const free = waits && balls.quiet() && (!busy || busy === 'working');
    if (!free) idle.stop();
    else if (!calm) idle.step(dt);
    poseMain();
    // Escribir transformaciones: la pose, con los resortes encima.
    const m = bodies.main.now;
    const sq = clamp(r.sq.x, -0.24, 0.24) + SQUAT * m.squat;
    const mainSize = [1 + sq * 0.82, 1 - sq] as const;
    main.lift.setAttribute('transform', `translate(${r.x.x.toFixed(2)} ${(-alto).toFixed(2)})`);
    main.all.setAttribute(
      'transform',
      `rotate(${(r.rot.x + m.lean + idle.now.sway).toFixed(2)}) skewX(${r.skew.x.toFixed(2)}) scale(${mainSize[0].toFixed(4)} ${mainSize[1].toFixed(4)})`,
    );
    main.headSpring.setAttribute(
      'transform',
      `translate(${(4 * m.near).toFixed(2)} ${(6 * m.near).toFixed(2)}) rotate(${r.head.x.toFixed(2)} 0 50) scale(${(1 + 0.07 * m.near).toFixed(3)})`,
    );
    main.armL.setAttribute('transform', `rotate(${r.armL.x.toFixed(2)})`);
    main.armR.setAttribute('transform', `rotate(${r.armR.x.toFixed(2)})`);
    // Under a box, the crown gives way. And he can throw it.
    const { up, turn } = idle.now.crown;
    main.crown.setAttribute(
      'transform',
      `translate(0 ${(6 * m.squat - up).toFixed(2)}) rotate(${(r.crown.x * (1 - 0.8 * m.squat) + 9 * m.near).toFixed(2)} 0 4) rotate(${turn.toFixed(1)} 0 -16) scale(1 ${(1 - 0.3 * m.squat).toFixed(3)})`,
    );
    placeHeld(main.held, carryY('main', m.squat), mainSize);
    const shadow = clamp(1 - alto / 320, 0.4, 1);
    main.contact.setAttribute(
      'transform',
      `translate(${r.x.x.toFixed(2)} 0) scale(${(shadow * (1 + sq * 0.6)).toFixed(3)} ${shadow.toFixed(3)})`,
    );
    dress(worker, bodies.worker.now, {
      sq: r.wsq.x,
      rot: r.wrot.x,
      head: r.whead.x,
      hat: r.hat.x,
    });
    if (other && bodies.other) dress(other, bodies.other.now);
    lamp.setAttribute('transform', `rotate(${r.lamp.x.toFixed(2)} 470 0)`);
    sway(Math.sin((r.lamp.x * Math.PI) / 180) * FLOOR_Y);

    // Mirada: hacia lo que pasa o hacia el puntero.
    const recent = pointer && now - pointer.at < 2500 ? pointer : null;
    const mainEyes = { x: mainX() + 14, y: FLOOR_Y - 140 - alto };
    gaze(
      main.pupils,
      mainEyes,
      lookAt ??
        listensTo ??
        recent ??
        idle.now.looks ??
        (workerBusy ? { x: set.worker, y: 300 } : null),
      7,
    );
    gaze(worker.pupils, { x: set.worker + 10, y: FLOOR_Y - 96 }, workerLookAt ?? recent, 5);

    balls.step(dt);
  };

  // Primer cuadro ya ubicado, después el ticker. Fuera de pantalla, la vida se pausa.
  tick();
  let running = false;
  let destroyed = false;
  let paused = false;
  let inSight = true;
  const start = () => {
    if (running || destroyed || paused || !inSight) return;
    running = true;
    lastNow = performance.now();
    gsap.ticker.add(tick);
    gsap.globalTimeline.resume();
  };
  const stop = () => {
    if (!running) return;
    running = false;
    gsap.ticker.remove(tick);
    gsap.globalTimeline.pause();
  };
  const pause = (on: boolean) => {
    paused = on;
    if (on) {
      blinking?.progress(1); // main can go on telling things: not with his eyes closed
      stop();
    } else start();
  };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      inSight = e.isIntersecting;
      if (inSight) start();
      else stop();
    }
  });
  io.observe(host);
  start();

  // ── Reacciones ──
  /** Where the box hangs, or null if there is none. */
  let hanging: number | null = null;
  const hang = (load: Load, { y = BLOCK_HANGING }: { y?: number } = {}) => {
    label(load);
    svg.classList.add('jh-hanging');
    gsap.killTweensOf(block);
    gsap.set([cord, block], { autoAlpha: 1 });
    gsap.set(doneMark, { autoAlpha: 0 });
    if (hanging === null)
      gsap.set(block, { x: MAIN_AT.x, y: calm ? y : skyY(), rotation: 0, scale: 1 });
    hanging = y;
    gsap.to(block, { y, duration: dur(0.5), ease: 'power2.out' });
  };

  /**
   * Brings everything to rest, quickly. What comes next blocks the page, and the picture that
   * stays on the screen has to be a finished drawing: nobody halfway through a bounce.
   */
  const still = () =>
    new Promise<void>((resolve) => {
      const end = performance.now() + 400;
      settling = true;
      const look = () => {
        const quiet =
          springs.every((s) => Math.abs(s.v) < STILL && Math.abs(s.x - s.t) < STILL) &&
          !bodies.main.moving &&
          balls.quiet() &&
          !fx.childElementCount;
        if (!calm && !quiet && performance.now() < end) {
          gsap.delayedCall(0.03, look);
          return;
        }
        settling = false;
        bodies.main.finish();
        for (const layer of [fx, fxFloor, fxWall]) {
          gsap.killTweensOf(Array.from(layer.children));
          layer.replaceChildren();
        }
        balls.clear();
        resolve();
      };
      look();
    });

  const dropOnMain = (load?: Load): Promise<void> =>
    new Promise((resolve) => {
      const from = hanging;
      hanging = null;
      svg.classList.remove('jh-hanging');
      if (load || from === null) label(load);
      alReposo();
      workerTl?.kill();
      // Si lo acababan de soltar, main todavía volvía a su lugar: el bloque
      // caía al costado. Se lo para en su sitio antes de apuntarle.
      drag = null;
      r.x.x = r.x.v = r.x.t = 0;
      r.rot.t = 0;
      r.sq.t = 0;
      alto = 0;
      vy = 0;
      const x = mainX();
      const lands = landsOn('main');
      faceLocked = 1;
      lookAt = { x, y: 0 };
      const shadow = el(fxFloor, 'ellipse', {
        class: 'jh-incoming',
        cx: x,
        cy: FLOOR_Y,
        rx: 20,
        ry: 5,
      });
      add(() => {
        gsap.killTweensOf(block);
        // The cord lets go and goes back up to the ceiling.
        if (from !== null && !calm) {
          const loose = el(fxWall, 'path', {
            class: 'jh-block-cord',
            d: `M${x} ${from - 104}V-1600`,
          });
          gsap.to(loose, {
            y: -500,
            duration: 0.4,
            ease: 'power2.in',
            onComplete: () => loose.remove(),
          });
        }
        reaction = gsap
          .timeline({
            onComplete: () =>
              void still().then(() => {
                busy = strips ? 'pieces' : 'working';
                resolve();
              }),
          })
          .set(cord, { autoAlpha: 0 })
          .set(block, {
            autoAlpha: 1,
            x,
            y: calm ? lands.y : (from ?? skyY()),
            rotation: from === null ? -4 : 0,
            scale: 1,
          })
          .call(
            () => {
              cue({ kind: 'fall' });
              // He sees it coming, and is done with everything else.
              balls.hands(false);
            },
            [],
            0,
          )
          .to(main.brows, { y: -6, duration: dur(0.15), ease: 'back.out(2)' }, 0)
          .to(main.mouthO, { attr: { ry: 10 }, duration: dur(0.12) }, 0)
          .to(main.mouth, { opacity: 0, duration: dur(0.08) }, 0)
          .to(
            shadow,
            { attr: { rx: 110, ry: 16 }, opacity: 0.5, duration: dur(0.36), ease: 'power2.in' },
            0,
          )
          .to(block, { ...lands, rotation: 0, duration: dur(0.34), ease: 'power2.in' }, dur(0.12))
          // It lands on his crown, his knees give and he holds it up. From here on it is a part of
          // him, and he only has eyes for it.
          .call(() => {
            busy = 'catching';
            shadow.remove();
            hold('main', true);
            cue({ kind: 'hold' });
            if (!calm) {
              r.sq.v += 3.5;
              r.head.v += 120;
            }
            dust(x, FLOOR_Y, 9, 110);
            impacto(x, lands.y, 0.6);
            // Over the box: at its sides there may be a window, a bubble or a sign.
            pop(x, lands.y - boxH - 14, '¡PUM!', 'jh-pop-strong', undefined, 0.2);
          })
          .to(main.lids, { scaleY: 0.35, duration: dur(0.05) }, '<')
          .call(() => (settling = true), [], `+=${dur(0.2)}`)
          .to(main.lids, { scaleY: 1, duration: dur(0.08) }, '<')
          .to(main.mouthO, { attr: { ry: 0.1 }, duration: dur(0.08) }, '<')
          .to(main.mouth, { opacity: 1, scaleX: 0.55, scaleY: 0.4, duration: dur(0.08) }, '<')
          .to(main.brows[0], { rotation: 15, y: 4, duration: dur(0.12) }, '<')
          .to(main.brows[1], { rotation: -15, y: 4, duration: dur(0.12) }, '<');
      });
    });

  const scissors = createScissors($('.jh-block-layer'), calm, () => cue({ kind: 'snip' }));
  const scissorsWait = (on: boolean) => {
    if (!on || hanging === null) scissors.away();
    else {
      const { up, tilt } = set.scissors;
      scissors.wait(MAIN_AT.x + boxW / 2 + 3, hanging - up, tilt);
    }
  };
  const cut = async (pieces: number): Promise<void> => {
    const foot = hanging ?? BLOCK_HANGING;
    if (locked) {
      await scissors.slip(MAIN_AT.x + 22, foot + LOCK_Y, () => {
        cue({ kind: 'clank' });
        pop(MAIN_AT.x + 104, foot - boxH + 6, '¡clonc!', '', 'cut');
        if (calm) return;
        gsap.fromTo(
          block,
          { rotation: 0 },
          { rotation: 5, duration: 0.07, yoyo: true, repeat: 5, ease: 'sine.inOut' },
        );
      });
      return;
    }
    const whole: Strips = { w: boxW, h: boxH, n: pieces };
    const lines = [blockBox, main.heldBox].map((place) => el(place, 'path', { class: 'jh-cut' }));
    gsap.set(lines, { strokeWidth: cutWidth(whole, 1.5) });
    await scissors.pass(MAIN_AT.x - boxW / 2, foot - boxH / 2, (x) => {
      const gone = clamp((MAIN_AT.x + boxW / 2 - x) / boxW, 0, 1);
      for (const line of lines) line.setAttribute('d', cutLines(whole, gone));
    });
    strips = whole;
    for (const { place, shape, url } of [leftClip, doneClip]) {
      shape.setAttribute('d', stripsShape(whole, 0, pieces));
      place.setAttribute('clip-path', url);
    }
    // They come apart, a little: the more there are, the less.
    gsap.to(lines, { strokeWidth: cutWidth(whole, 5), duration: dur(0.2), ease: 'back.out(3)' });
    if (!calm)
      gsap.fromTo(block, { scale: 1.06 }, { scale: 1, duration: 0.28, ease: 'back.out(3)' });
  };

  /** Where a finished box stays, at his side. */
  const doneAt = () => {
    const { x, y, scale } = set.done;
    return {
      x: mainX() + x,
      y: FLOOR_Y + y,
      scale: Math.min(0.9, scale * downScale),
      rotation: Math.sign(x) * 7,
    };
  };
  const piece = (done: number) => {
    if (!strips) return;
    const { h, n: all } = strips;
    if (done === 1) {
      gsap.killTweensOf(block);
      block.classList.add('is-fixed');
      gsap.set(block, { ...doneAt(), autoAlpha: 1, rotation: 0 });
      // It isn't so bad this way: he can look up from it.
      lookAt = null;
      gsap.to(main.brows, { y: 0, rotation: 0, duration: dur(0.15) });
      mouthNormal();
    }
    leftClip.shape.setAttribute('d', stripsShape(strips, done, all));
    // The ones that are done, one over the other, rest on the floor.
    doneClip.shape.setAttribute('d', stripsShape(strips, 0, done));
    blockBox.setAttribute('transform', `translate(0 ${h * (1 - done / all)})`);
    // And lighter and lighter.
    const heavy = weight * (Math.ceil((1 - done / all) * 5) / 5);
    if (carries && carries.squat !== heavy) carries = carrying('main', boxW, heavy);
    cue({ kind: 'piece' });
  };

  const thaw = (): Promise<void> =>
    new Promise((resolve) => {
      const { done } = set;
      const from = carriedBy('main');
      const to = doneAt();
      busy = false;
      hold('main', false);
      block.classList.add('is-fixed');
      lookAt = null;
      mouthNormal();
      add(() => {
        gsap.killTweensOf(block);
        reaction = gsap.timeline().to(main.brows, { y: 0, rotation: 0, duration: dur(0.15) }, 0);
        if (strips) {
          // It is all there already.
          reaction.to(block, { ...to, duration: dur(0.2), ease: 'back.out(3)' }, 0);
        } else {
          reaction
            .set(block, { autoAlpha: 1, ...from, rotation: 0, scale: 1 }, 0)
            // First down and then out of the way: right over his side there may be a window or a
            // bubble, and it would pass behind.
            .to(block, { x: to.x, duration: dur(0.48), ease: 'power2.in' }, 0)
            .to(
              block,
              {
                y: to.y,
                rotation: to.rotation,
                scale: to.scale,
                duration: dur(0.48),
                ease: 'power2.out',
              },
              0,
            )
            .call(() => {
              dust(to.x, to.y - 8, 6, 70);
              impacto(to.x, FLOOR_Y, 0.25);
            });
        }
        reaction
          .set(doneMark, { autoAlpha: 1 })
          .fromTo(
            doneIn,
            { scale: 0.2, transformOrigin: '50% 50%' },
            { scale: 1, duration: dur(0.25), ease: 'back.out(2.4)' },
          )
          .call(() => {
            faceLocked = 0;
            balls.hands(true);
            resolve();
          });
        // With no room for it at his side, it doesn't stay in the way.
        if (!done.stays) reaction.to(block, { autoAlpha: 0, duration: dur(0.3) }, '+=1');
      });
    });

  /** La entrada por la puerta, dos saltos hasta su lugar. No-op si ya está. */
  let entering: gsap.core.Timeline | null = null;
  const enterDoor = (tl: gsap.core.Timeline) => {
    if (workerIn) return;
    workerIn = true;
    const doorDx = set.door - set.worker;
    tl.call(() => cue({ kind: 'door' }))
      .to(door, {
        scaleX: 0.12,
        duration: dur(0.25),
        ease: 'power2.out',
      })
      .set(worker.rig, { x: doorDx, ...DOORSTEP })
      .set(worker.contact, { x: doorDx, y: DOORSTEP.y })
      .to(worker.pose, { autoAlpha: 1, duration: dur(0.15) })
      .call(() => pop(set.door, 116, '¡voy!', '', 'door'));
    // Dos saltos hasta su lugar, bajando del umbral al piso.
    tl.to(worker.rig, { x: doorDx * 0.5, y: -110, duration: dur(0.17), ease: 'power2.out' })
      .to(worker.rig, {
        y: -30,
        scale: 0.9,
        duration: dur(0.17),
        ease: 'power2.in',
      })
      .to(worker.contact, { x: doorDx * 0.5, y: -30, duration: dur(0.34) }, `>-${dur(0.34)}`)
      .call(() => {
        if (!calm) r.wsq.v += 5;
      })
      .to(worker.rig, { x: doorDx * 0.15, y: -80, duration: dur(0.16), ease: 'power2.out' })
      .to(worker.rig, {
        x: 0,
        y: 0,
        scale: 1,
        duration: dur(0.17),
        ease: 'power2.in',
      })
      .to(worker.contact, { x: 0, y: 0, duration: dur(0.33) }, `>-${dur(0.33)}`)
      .call(() => {
        if (!calm) r.wsq.v += 6;
        dust(set.worker, FLOOR_Y, 7, 70);
        impacto(set.worker, FLOOR_Y, 0.4);
      })
      .to(door, { scaleX: 1, duration: dur(0.3), ease: 'back.out(1.6)' }, '+=0.05');
  };

  const workerLeave = (): Promise<void> =>
    new Promise((resolve) => {
      if (!workerIn) return resolve();
      workerIn = false;
      workerLookAt = null;
      const doorDx = set.door - set.worker;
      const tl = add(() => gsap.timeline({ onComplete: resolve }));
      tl.call(() => {
        cue({ kind: 'door' });
        pop(set.worker, FLOOR_Y - 206, '¡chau!', '', 'worker');
      })
        .to(door, {
          scaleX: 0.12,
          duration: dur(0.25),
          ease: 'power2.out',
        })
        .to(worker.rig, { x: doorDx * 0.5, y: -90, duration: dur(0.2), ease: 'power2.out' })
        .to(worker.rig, { x: doorDx, ...DOORSTEP, duration: dur(0.2), ease: 'power2.in' })
        .to(worker.contact, { x: doorDx, y: DOORSTEP.y, duration: dur(0.4) }, `>-${dur(0.4)}`)
        .to(worker.pose, { autoAlpha: 0, duration: dur(0.15) })
        .to(door, { scaleX: 1, duration: dur(0.3), ease: 'back.out(1.6)' })
        .set([worker.rig, worker.contact], { x: 0, y: 0, scale: 1 });
    });

  /** Another one looks out of the door, and there he stays. No-op if he is there already. */
  let atDoor = false;
  const looksOut = (tl: gsap.core.Timeline) => {
    if (atDoor) return;
    atDoor = true;
    tl.call(() => cue({ kind: 'door' }))
      .to(door, { scaleX: 0.12, duration: dur(0.25), ease: 'power2.out' })
      .to(twin, { autoAlpha: 1, duration: dur(0.15) })
      .call(() => pop(set.other, 116, '¡voy!', '', 'door'));
  };

  const handToWorker = (load?: Load, to: Helper = 'worker'): Promise<void> =>
    new Promise((resolve) => {
      const him = helper(to);
      label(load, him);
      hanging = null;
      svg.classList.remove('jh-hanging');
      gsap.set([cord, doneMark], { autoAlpha: 0 });
      // Si todavía estaba entrando, termina de entrar de una.
      entering?.progress(1);
      workerTl?.kill();
      reaction?.kill();
      reaction = null;
      workerIsBusy(true);
      const lands = landsOn(to);
      const { x, k } = placeOf(to);
      const tl = add(() => gsap.timeline({ onComplete: resolve }));
      workerTl = tl;
      if (to === 'other') looksOut(tl);
      else enterDoor(tl);
      // He sees it coming, with his arms up: this is what he is here for.
      tl.call(() => {
        bodies[to]?.pose(carrying('worker', boxW, 0));
        if (to === 'worker') workerLookAt = { x, y: 0 };
      })
        .set(block, {
          autoAlpha: 1,
          x: lands.x,
          y: calm ? lands.y : skyY(),
          rotation: 3,
          scale: k,
        })
        .to(him.brows, { y: -5, duration: dur(0.12) })
        .to(
          block,
          { y: lands.y, rotation: 0, duration: dur(0.32), ease: 'power2.in' },
          `+=${dur(0.08)}`,
        )
        .call(() => {
          hold(to, true);
          if (!calm && to === 'worker') r.wsq.v += 3;
          impacto(x, lands.y, 0.35);
          cue({ kind: 'catch' });
          workerLookAt = null;
        })
        .to(him.brows[0], { rotation: 16, y: 3, duration: dur(0.12) }, `+=${dur(0.14)}`)
        .to(him.brows[1], { rotation: -16, y: 3, duration: dur(0.12) }, '<')
        .call(() => {
          if (calm) return;
          // While he counts, the two of them tremble and the box throws sparks.
          jitter = gsap.fromTo(
            him.lift,
            { x: -1.3 },
            { x: 1.3, duration: 0.05, yoyo: true, repeat: -1, ease: 'sine.inOut' },
          );
          const spark = () => {
            const at = carriedBy(to);
            const side = (seeded(performance.now()) - 0.5) * boxW * 0.8;
            sparks(at.x + side * k, at.y - 70 * k, fx, 3);
            sparkCall = gsap.delayedCall(0.18, spark);
          };
          spark();
        });
    });

  const stopWork = () => {
    jitter?.kill();
    sparkCall?.kill();
    jitter = null;
    sparkCall = null;
    for (const him of [worker, other]) if (him) gsap.set(him.lift, { x: 0 });
  };

  const deliver = (answer: Answer, from: Helper = 'worker'): Promise<void> =>
    new Promise((done) => {
      stopWork();
      workerTl?.kill();
      const him = helper(from);
      drawAnswer(him.answer, answer);
      const up = landsOn(from);
      const { x, k } = placeOf(from);
      // From the door there is nowhere to walk: the first one is in front of it.
      const walks = from === 'worker' && !walked;
      const walk = walks ? clamp(set.worker + GIVES.x - rightHand().x, 0, WALK) : 0;
      walked ||= walks;
      const gives = { x: x + GIVES.x * k - walk, y: FLOOR_Y + GIVES.y };
      /** The letter goes to wherever main's hand is by then: you may be giving him something. */
      const way = { gone: 0 };
      const fly = () => {
        const hand = bodies.main.hand('r');
        const to = { x: mainX() + hand.x, y: FLOOR_Y - alto + hand.y };
        gsap.set(letter, {
          x: gives.x + (to.x - gives.x) * way.gone,
          y: gives.y + (to.y - gives.y) * way.gone,
        });
      };
      const far = Math.abs(gives.x - rightHand().x);
      add(() => {
        const tl = gsap.timeline({
          onComplete: () => {
            workerIsBusy(false);
            done();
          },
        });
        workerTl = tl;
        // Done: he stands up straight and the box turns into its answer, for you to read.
        tl.call(() => bodies[from]?.pose(carrying('worker', ANSWER_W, 0)), [], 0)
          .to(him.brows, { rotation: 0, y: 0, duration: dur(0.2) }, 0)
          .to(him.heldBox, { scale: 0, duration: dur(0.16), ease: 'back.in(2)' }, 0)
          .set(him.heldBox, { autoAlpha: 0 })
          .fromTo(
            him.answer,
            { autoAlpha: 1, scale: 0.2 },
            { scale: 1, duration: dur(0.24), ease: 'back.out(2)' },
          )
          .call(
            () => {
              cue({ kind: 'deliver' });
              sparks(up.x, up.y - 40, fx, 8);
            },
            [],
            '<',
          )
          // It goes in a letter, down first and then out: at his side there may be a window.
          .addLabel('gives', `+=${SHOWN_S}`)
          .to(him.answer, { scale: 0.3, duration: dur(0.14), ease: 'power2.in' }, 'gives')
          .call(() => bodies[from]?.pose(GIVE), [], '>')
          .set(him.answer, { autoAlpha: 0 }, '<')
          .set(letter, { autoAlpha: 1, x: up.x, y: up.y - 20, scale: 0.8, rotation: 0 }, '<')
          .to(letter, { x: gives.x + walk, duration: dur(0.26), ease: 'power2.in' }, '<')
          .to(
            letter,
            { y: gives.y, scale: 1, rotation: -8, duration: dur(0.26), ease: 'power2.out' },
            '<',
          );
        // The first time he takes it over, as far as he can go.
        const step = (x: number, y: number, ease: string) => {
          tl.to([worker.rig, worker.contact], { x: -x, duration: dur(0.1), ease: 'none' })
            .to(worker.rig, { y: -y, duration: dur(0.1), ease }, '<')
            .to(letter, { x: gives.x + walk - x, y: gives.y - y, duration: dur(0.1), ease }, '<');
        };
        if (walk) {
          for (const n of [0, 1]) {
            step(((n + 0.5) * walk) / 2, 16, 'power2.out');
            step(((n + 1) * walk) / 2, 0, 'power2.in');
          }
        }
        tl.call(() => (taking = true))
          .to(way, {
            gone: 1,
            duration: dur(clamp(far / 640, 0.2, 0.5)),
            ease: 'power1.inOut',
            onUpdate: fly,
          })
          .to(letter, { rotation: 6, duration: dur(0.3) }, '<')
          .call(() => {
            if (!calm) r.sq.v += 2.5;
            bodies[from]?.pose(REST.worker);
          })
          .to([worker.rig, worker.contact], { x: 0, duration: dur(walk ? 0.3 : 0.001) }, '<')
          .to(letter, { scale: 0, duration: dur(0.2), ease: 'back.in(2)' }, `<${dur(0.4)}`)
          .call(() => {
            taking = false;
            const { x, y } = bodies.main.hand('r');
            sparks(mainX() + x, FLOOR_Y + y, fx, 5);
          })
          .set(letter, { autoAlpha: 0 });
      });
    });

  const fumble = (who: Helper = 'worker'): Promise<void> =>
    new Promise((done) => {
      stopWork();
      workerTl?.kill();
      const { brows, mouth } = helper(who);
      const from = carriedBy(who);
      const { x, k } = placeOf(who);
      const falls = who === 'worker' ? x + set.slips : x;
      hold(who, false);
      add(() => {
        workerTl = gsap
          .timeline({
            onComplete: () => {
              workerIsBusy(false);
              done();
            },
          })
          .set(block, { autoAlpha: 1, ...from, rotation: 0, scale: k })
          .call(() => cue({ kind: 'fumble' }))
          .to(block, {
            x: falls,
            y: FLOOR_Y + 14,
            rotation: Math.sign(set.slips) * 70,
            duration: dur(0.4),
            ease: 'power2.in',
          })
          // Nobody smiles at a box on the floor.
          .to(mouth, { scaleY: -1, duration: dur(0.12) }, '<')
          .to(brows[0], { rotation: -18, y: -2, duration: dur(0.12) }, '<')
          .to(brows[1], { rotation: 18, y: -2, duration: dur(0.12) }, '<')
          .call(() => {
            dust(falls, FLOOR_Y, 8, 80);
            impacto(falls, FLOOR_Y, 0.5);
            pop(x, FLOOR_Y - 220, '¡uy!');
          })
          .to(block, { autoAlpha: 0, duration: dur(0.4) }, '+=0.8')
          .to(brows, { rotation: 0, y: 0, duration: dur(0.2) }, '<')
          .to(mouth, { scaleY: 1, duration: dur(0.2) }, '<');
      });
    });

  const workerEnter = (): Promise<void> =>
    new Promise((resolve) => {
      if (workerIn) return resolve();
      const tl = add(() =>
        gsap.timeline({
          onComplete: () => {
            entering = null;
            workerActs(workerBusy);
            resolve();
          },
        }),
      );
      entering = tl;
      workerActs(true);
      enterDoor(tl);
    });

  const jump = (speed: number) => {
    vy = speed;
    alto = Math.max(alto, 1);
    r.crown.v += 500;
  };
  const celebrate = (who: Who | 'all' = 'main') => {
    cue({ kind: 'cheer' });
    if (calm) return;
    if (who === 'worker' || (who === 'all' && workerIn)) {
      r.wsq.v += 7;
      r.hat.v += 460;
      sparks(set.worker, FLOOR_Y - 200, fx, 10);
    }
    if (who === 'worker') return;
    jump(JUMP);
    bounces = who === 'all';
    sparks(mainX(), FLOOR_Y - 260, fx, 10);
  };

  /** For as long as he looks at something that isn't you. */
  let looking: gsap.core.Tween | null = null;
  const lookFor = (seconds: number, at: Point | null) => {
    if (looking || at) lookAt = at;
    looking?.kill();
    looking = at && gsap.delayedCall(seconds, () => (lookAt = looking = null));
  };
  const point = (at: Point | null) => {
    pointing = !!at;
    lookFor(POINTS_S, at);
  };
  const thud = (at: Point) => {
    impacto(at.x, at.y, 0.8);
    for (const side of [-1, 1]) dust(at.x + side * 120, Math.max(at.y, FLOOR_Y) + 14, 5, 60);
    lookFor(STARES_S, at);
  };

  const invite = (on: boolean) => doorWrap.classList.toggle('is-inviting', on);

  const reset = () => {
    point(null);
    bounces = false;
    stopWork();
    scissors.away();
    for (const t of [workerTl, entering]) t?.kill();
    workerTl = entering = null;
    alReposo();
    hanging = null;
    svg.classList.remove('jh-hanging');
    workerIsBusy(false);
    workerLookAt = null;
    workerIn = startsIn;
    walked = false;
    listening = null;
    atDoor = false;
    invite(false);
    tray.show(false);
    gsap.killTweensOf([block, letter, door]);
    gsap.set([block, letter, cord], { autoAlpha: 0 });
    for (const who of ['worker', 'other'] as const) {
      if (who === 'other' && !other) continue;
      const him = helper(who);
      hold(who, false);
      gsap.killTweensOf([him.pose, him.rig, him.contact, him.heldBox, him.answer]);
      gsap.killTweensOf([him.mouth, ...him.brows]);
      gsap.set(him.contact, { x: 0, y: 0 });
      gsap.set(him.pose, { autoAlpha: startsIn && who === 'worker' ? 1 : 0 });
      gsap.set(him.rig, { x: 0, y: 0, scale: 1 });
      gsap.set(him.brows, { rotation: 0, y: 0 });
      gsap.set(him.mouth, { scaleY: 1 });
    }
    gsap.set(door, { scaleX: 1 });
    fx.replaceChildren();
    lastPop.clear();
    balls.clear();
    balls.hands(true);
    for (const body of Object.values(bodies)) body.finish();
  };

  const toScene = (clientX: number, clientY: number) => {
    const p = new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: p.x, y: p.y };
  };

  let insets: FrameInsets | null = null;
  let camera: gsap.core.Tween | undefined;
  let travels = false;
  /** How wide the container was the last time. */
  let width = 0;
  const viewListeners: (() => void)[] = [];
  const viewChanged = () => {
    for (const l of viewListeners) l();
  };
  const toScreen = (x: number, y: number) => {
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const box = host.getBoundingClientRect();
    const p = new DOMPoint(x, y).matrixTransform(ctm);
    return { x: p.x - box.left, y: p.y - box.top };
  };
  /** Moves the worker, his light, the door and the tray to where the set says. */
  const furnish = () => {
    const at = `translate(${set.worker} ${WORKER_AT.y})`;
    worker.pose.setAttribute('transform', at);
    const { x, y, k } = placeOf('other');
    twin.setAttribute('transform', `translate(${x} ${y}) scale(${k})`);
    $('.jh-door-at').setAttribute('transform', `translate(${set.door - DOOR_X} 0)`);
    swayed = NaN;
    tray.place(set.tray);
  };
  furnish();
  const fit = () => {
    if (!insets) return;
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    const { content } = set;
    const x = content.x - (insets.wallLeft ?? 0);
    const wide = content.w + (insets.wallLeft ?? 0) + (insets.wallRight ?? 0);
    const room = Math.max(h - insets.top - insets.bottom, h * 0.2);
    const k = Math.min(w / wide, room / content.h);
    svg.style.setProperty('--jh-label', labelScale(k).toFixed(3));
    // Centrado en el hueco libre: si sobra alto (un escenario alto y angosto), la
    // pared y el piso se reparten lo que sobra.
    const left = (w - wide * k) / 2;
    const top = insets.top + (room - content.h * k) * 0.5;
    const viewBox = [x - left / k, content.y - top / k, w / k, h / k]
      .map((n) => n.toFixed(2))
      .join(' ');
    camera?.kill();
    const seen = svg.viewBox.baseVal;
    const unit = width / seen.width;
    width = w;
    if (!travels) {
      svg.setAttribute('viewBox', viewBox);
      viewChanged();
      return;
    }
    // La cámara viaja (no salta), y lo que va encima la sigue cuadro a cuadro. It starts from what
    // was in sight, just as big and in the same place.
    travels = false;
    svg.setAttribute('viewBox', `${seen.x} ${seen.y} ${w / unit} ${h / unit}`);
    viewChanged();
    camera = gsap.to(svg, {
      attr: { viewBox },
      duration: 0.6,
      ease: 'power2.inOut',
      onUpdate: viewChanged,
    });
  };
  const resize = new ResizeObserver(() => {
    fit();
    viewChanged();
  });
  resize.observe(host);

  return {
    hang,
    dropOnMain,
    thaw,
    scissors: scissorsWait,
    cut,
    piece,
    handToWorker,
    deliver,
    fumble,
    workerEnter,
    workerLeave,
    invite,
    knock,
    touch,
    listen: (how, what) => {
      listening = how;
      missing = what ?? null;
      if (!how) idle.stop();
    },
    callYou: (how) => {
      if (listening) idle.call(how);
    },
    attend,
    look(at) {
      listensTo = at;
    },
    point,
    thud,
    onTouch: (listener) => touchListeners.push(listener),
    balls,
    tray,
    celebrate,
    pause,
    reset,
    toScene,
    toScreen,
    onView: (listener) => viewListeners.push(listener),
    onCue: (listener) => cueListeners.push(listener),
    frame: (next, { set: name = 'home' } = {}) => {
      insets = next;
      if (set !== SETS[name]) {
        set = SETS[name];
        furnish();
      }
      fit();
    },
    travel: () => {
      travels = running && !calm;
    },
    destroy: () => {
      stop();
      destroyed = true;
      resize.disconnect();
      camera?.kill();
      viewListeners.length = 0;
      cueListeners.length = 0;
      touchListeners.length = 0;
      gsap.globalTimeline.resume();
      io.disconnect();
      svg.removeEventListener('pointerdown', onDown);
      svg.removeEventListener('pointermove', onMove);
      svg.removeEventListener('pointerup', onUp);
      svg.removeEventListener('pointercancel', onUp);
      svg.removeEventListener('lostpointercapture', onUp);
      svg.removeEventListener('pointerleave', onLeave);
      mainPose.removeEventListener('touchstart', noScroll);
      stopWork();
      idle.stop();
      for (const t of [blinkCall, reaction, workerTl, entering, showing, looking]) t?.kill();
      gsap.killTweensOf(Array.from(svg.querySelectorAll('*')));
      host.innerHTML = '';
    },
  };
}
