import gsap from 'gsap';
import { DOOR_X, MAIN_AT, SCENE_SVG, WORKER_AT } from './scene.art';
import { Box, boxSize, drawBox, PRIMES_BOX } from './scene.box';
import { clamp, jugglePoint, MAX_STEP, seeded, spring, Spring, stepSprings } from './scene.physics';
import { SetName, SETS } from './scene.sets';
import { svgEl as el } from './scene.svg';
import { createTray, Tray } from './scene.tray';

/**
 * Escena de la historia: `main` (el hilo principal) hace malabares con lo que
 * atiende. Tres capas que no se pisan (ver la skill de animación vectorial):
 *  - vida: respiración, parpadeo, malabar, viento; se pausa fuera de pantalla;
 *  - toque: resortes que suman velocidad (tocar, arrastrar, soltar);
 *  - reacción: los gags guionados con GSAP (el cálculo cae, el worker ataja).
 *
 * La escena NO calcula nada: el componente corre el cálculo real (en el main o
 * en un worker) y le avisa. Cuando el cálculo va en el main, la escena queda
 * quieta de verdad porque vive en ese hilo: el monitor marca el plano rojo y el
 * reloj salta, igual que el pulso del theme.
 *
 * Busy is not frozen: with the box in his arms main stays in color, looking at it. What gets
 * iced is the page (`.pp-iced`), and that is up to whoever uses the scene.
 */
/**
 * Lo que pasa en la escena y se puede oír. La escena solo avisa; quien quiera
 * sonido (la pantalla de nivel) decide qué suena.
 */
export type SceneCue =
  | { kind: 'hit'; force: number }
  | { kind: 'poke'; who: Who; angry: boolean }
  | {
      kind:
        | 'twinkle'
        | 'lamp'
        | 'lift'
        | 'spill'
        /** Main has the box in his arms: from here on he answers nobody. */
        | 'hold'
        | 'fall'
        | 'thaw'
        | 'knock'
        | 'door'
        | 'catch'
        | 'deliver'
        | 'fumble'
        | 'cheer';
    };

export interface Scene {
  /**
   * A box hangs from the ceiling over main, with its foot at `y`, and waits there. If one was
   * already hanging it changes in place: it can grow, or go up and down.
   */
  hang(load: Load, options?: { y?: number }): void;
  /**
   * The box falls on main (from its cord, if it was hanging) and he takes it in his arms.
   * Resolves with everything already still: the real work can start.
   */
  dropOnMain(load?: Load): Promise<void>;
  /** The real work is over: main puts the box down, done. Resolves when it is on the floor. */
  thaw(): Promise<void>;
  /** El worker entra (si no estaba) y ataja el trabajo. Resuelve cuando lo tiene. */
  handToWorker(load?: Load): Promise<void>;
  /** El worker terminó: el trabajo se vuelve resultado y se lo pasa a main. */
  deliver(label: string): Promise<void>;
  /** El worker falló: suelta el bloque. */
  fumble(): Promise<void>;
  /** El worker entra por la puerta sin nada en las manos. */
  workerEnter(): Promise<void>;
  /** He goes back through the door: `terminate()`. */
  workerLeave(): Promise<void>;
  /** The door calls for a knock, or stops calling. */
  invite(on: boolean): void;
  /** Someone knocked on the door. */
  onKnock(listener: () => void): void;
  /** Where main keeps what came while he was busy. */
  tray: Tray;
  /** Muestra (o esconde, con null) el tablero de la pared con su título. */
  board(title: string | null, value?: string): void;
  /** Cambia el valor del tablero; con `from`, el dato sale volando de ese personaje. */
  boardValue(value: string, from?: Who): Promise<void>;
  /** Un clic que esperó en la fila: aparece donde se hizo (con su cartel) y vuela hasta main. */
  queuedClick(x: number, y: number, label: string): Promise<void>;
  /** Whoever did the job jumps for joy. */
  celebrate(who?: Who): void;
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
  /** Someone was touched. It also comes for the touches main can't answer yet. */
  onTouch(listener: (touch: SceneTouch) => void): void;
  /** A numbered mark on every spot, one after the other. With none, it takes them away. */
  marks(spots: readonly { x: number; y: number }[]): void;
  /** Avisa de cada golpe, toque y momento de la escena (para el sonido). */
  onCue(listener: (cue: SceneCue) => void): void;
  /**
   * Avisa cada vez que main atrapa una pelota del malabar: cada pelota es algo
   * que main atiende (0 un clic, 1 el código, 2 dibujar). Ocupado, no atrapa
   * nada.
   */
  onJuggle(listener: (ball: JuggleBall) => void): void;
  /**
   * Fija un elemento HTML a un punto de la escena, escalado con ella. Sirve para
   * lo que tiene que moverse aunque main esté congelado (el compositor no anima
   * SVG). Devuelve la función que lo suelta.
   */
  pin(node: HTMLElement, x: number, y: number): () => void;
  /**
   * Encuadra la escena en su contenedor: lo importante (el `content` de su set) entra
   * entero en el hueco que dejan libre los bordes (`insets`, en px) y la sala sigue
   * hasta los bordes. Se recalcula al cambiar el tamaño. With `pan`, the camera travels.
   */
  frame(insets: FrameInsets, options?: { pan?: boolean; set?: SetName }): void;
  destroy(): void;
}

export interface SceneOptions {
  /** Only what the levels use: no clock, no pulse and no plants. */
  bare?: boolean;
  /** Whether main juggles while he is free. */
  juggles?: boolean;
  /** The worker is already in his place when the scene opens. */
  workerIn?: boolean;
}

export type Who = 'main' | 'worker';
export interface SceneTouch {
  who: Who;
  /** `event.timeStamp`: when it was done, not when main got to it. */
  at: number;
  /** In units of the drawing. */
  x: number;
  y: number;
}
/** The balls, in order: a click, the code, drawing. */
export type JuggleBall = 0 | 1 | 2;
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
const BALL_R = 15;
const FLOOR_Y = MAIN_AT.y;
const ECG_N = 95;
const ECG_STEP_MS = 25;
const JUGGLE_RATE = 0.55; // vueltas por segundo
const HAND_Y = -60; // altura de las manos de main sobre sus pies
const BLOCK_ON_MAIN = MAIN_AT.y - 244;
const BLOCK_ON_WORKER = WORKER_AT.y - 186;
/** Hanging, its foot is right above the crown. */
const BLOCK_HANGING = MAIN_AT.y - 286;
/** The box in main's arms (`.jh-held-box`): the one that falls ends exactly there. */
const HELD = { x: 4, y: MAIN_AT.y + 10, scale: 0.94 };
/** A taller box would cover his face: in his arms it gets smaller. */
const HELD_MAX = 124;
/** The letter flies low, under the window of the page. */
const LETTER_Y = 452;
/** Marks that fit on main without covering him; the rest of the touches are counted elsewhere. */
const MAX_MARKS = 5;
const BOARD = { x: 330, y: 150 };
/** Slower than this (units or degrees per second), a spring looks still. */
const STILL = 1.5;

type BallMode = 'juggle' | 'fall' | 'rest' | 'return';
interface Ball {
  g: SVGGElement;
  offset: number;
  mode: BallMode;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  angle: number;
  /** Para `return`: desde dónde y cuánto lleva. */
  fromX: number;
  fromY: number;
  p: number;
  /**
   * Cuánto falta para que vuelva a las manos (segundos; negativo: nadie la
   * llamó). Mientras tanto sigue cayendo o quieta en el piso: si pasara a
   * `return` al instante, quedaría colgada en el aire sin caer.
   */
  pick: number;
}

const POKE_HEAD = ['¡ey!', '¡mi corona!', '¡boing!'];
const POKE_BODY = ['¡jiji!', '¡boing!', '¡cosquillas!'];
/** Many touches in a row. He is answering them, so he can't say he is busy. */
const POKE_ANGRY = ['¡de a uno!', '¡uff!', '¡ya va, ya va!'];
const POKE_WORKER = ['¡a la orden!', '¡boing!', '¡ups!'];

export function createScene(
  host: HTMLElement,
  calm: boolean,
  { bare = false, juggles = true, workerIn: startsIn = false }: SceneOptions = {},
): Scene {
  host.innerHTML = SCENE_SVG;
  const svg = host.querySelector('svg') as SVGSVGElement;
  svg.classList.toggle('jh-bare', bare);
  const $ = <T extends Element = SVGGElement>(sel: string): T => svg.querySelector(sel) as T;
  const $$ = (sel: string): SVGElement[] => Array.from(svg.querySelectorAll<SVGElement>(sel));
  const cueListeners: ((cue: SceneCue) => void)[] = [];
  const cue = (c: SceneCue) => {
    for (const l of cueListeners) l(c);
  };
  const juggleListeners: ((ball: JuggleBall) => void)[] = [];
  const dur = (s: number) => (calm ? 0 : s);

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
    lids: $$('.jh-main-head .jh-eye-lid'),
    pupils: $$('.jh-main-head .jh-pupil'),
    brows: $$('.jh-main-head .jh-brow'),
    mouth: $('.jh-main-head .jh-mouth'),
    mouthO: $('.jh-main-head .jh-mouth-o'),
    held: $('.jh-held'),
  };
  const worker = {
    pose: $('.jh-worker-pose'),
    rig: $('.jh-worker-rig'),
    all: $('.jh-worker-all'),
    body: $('.jh-worker-body'),
    headSpring: $('.jh-worker-headspring'),
    armL: $('.jh-worker-arm-l'),
    armR: $('.jh-worker-arm-r'),
    hat: $('.jh-hat'),
    lids: $$('.jh-worker-pose .jh-eye-lid'),
    pupils: $$('.jh-worker-pose .jh-pupil'),
    brows: $$('.jh-worker-pose .jh-brow'),
    mouth: $('.jh-worker-pose .jh-mouth'),
  };
  const block = $('.jh-block');
  const blockBox = $('.jh-block-box');
  const heldBox = $('.jh-held-box');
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
  const front = $('.jh-front');
  const ecgLive = $<SVGPathElement>('.jh-ecg-live');
  const ecgDead = $<SVGPathElement>('.jh-ecg-dead');
  const led = $('.jh-led');
  const secHand = $('.jh-sec');
  const minHand = $('.jh-min');
  const hourHand = $('.jh-hour');

  // ── Detalle por código (con semilla: sale igual en cada carga) ──
  const ticks = $('.jh-ticks');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r0 = i % 3 === 0 ? 40 : 46;
    el(ticks, 'path', {
      class: 'jh-tick',
      d: `M${Math.sin(a) * r0} ${-Math.cos(a) * r0}L${Math.sin(a) * 51} ${-Math.cos(a) * 51}`,
    });
  }
  const grid = $('.jh-grid');
  for (let x = 656; x < 850; x += 24)
    el(grid, 'path', { class: 'jh-grid-line', d: `M${x} 86V184` });
  for (let y = 98; y < 184; y += 24)
    el(grid, 'path', { class: 'jh-grid-line', d: `M656 ${y}H844` });

  // Tablero de la pared (lo usan los niveles que cuentan algo). Entre el reloj y
  // la lámpara, para que el cono de luz no lo tape.
  const boardG = el($('.jh-back'), 'g', {
    class: 'jh-board',
    transform: `translate(${BOARD.x} ${BOARD.y})`,
  });
  el(boardG, 'path', { class: 'jh-trim-line', d: 'M0 -92V-58' });
  el(boardG, 'rect', { class: 'jh-bezel', x: -70, y: -58, width: 140, height: 104, rx: 14 });
  el(boardG, 'rect', { class: 'jh-screen', x: -60, y: -48, width: 120, height: 84, rx: 8 });
  const boardTitle = el(boardG, 'text', {
    class: 'jh-screen-label',
    y: -30,
    'text-anchor': 'middle',
  });
  const boardNum = el(boardG, 'text', { class: 'jh-board-value', y: 22, 'text-anchor': 'middle' });
  gsap.set(boardG, { autoAlpha: 0 });

  let heldScale = HELD.scale;
  /** What is written on the box, on the one that falls and on the one main holds. */
  const label = (load: Load = PRIMES_BOX) => {
    const box: Box = 'words' in load ? load : { words: load };
    drawBox(blockBox, box);
    drawBox(heldBox, box);
    const { w, h } = boxSize(box);
    heldScale = Math.min(HELD.scale, HELD_MAX / h);
    heldBox.setAttribute('transform', `translate(${HELD.x} 10) scale(${heldScale.toFixed(3)})`);
    cord.setAttribute('transform', `translate(0 ${112 - h})`);
    doneMark.setAttribute('transform', `translate(${w / 2 - 4} ${8 - h})`);
  };

  // Planta en primer plano: hojas que enmarcan, más densas en los bordes.
  const plantL = el(front, 'g', { class: 'jh-plant jh-plant-left' });
  const plantR = el(front, 'g', { class: 'jh-plant' });
  const leaf = (g: SVGGElement, baseX: number, i: number, dir: number) => {
    const h = 120 + seeded(i + 3) * 150;
    const lean = dir * (30 + seeded(i + 9) * 110);
    const x = baseX + (seeded(i + 17) - 0.5) * 50;
    const w = 16 + seeded(i + 23) * 14;
    // A point at a share of the way from the root to the tip, and to one side of that line. The
    // width goes across the leaf, not across the page: a leaf that leans a lot stays a leaf.
    const len = Math.hypot(lean, h);
    const at = (along: number, side: number) =>
      `${(x + lean * along + (h / len) * side).toFixed(1)} ${(572 - h * along + (lean / len) * side).toFixed(1)}`;
    el(g, 'path', {
      class: i % 3 ? 'jh-leaf' : 'jh-leaf jh-leaf-light',
      d: `M${at(0, 0)}C${at(0.45, -w)} ${at(0.86, -w * 0.5)} ${at(1, 0)}C${at(0.8, w * 0.6)} ${at(0.4, w)} ${at(0, 0)}Z`,
    });
  };
  for (let i = 0; i < 9; i++) leaf(plantL, 40, i, i % 2 ? 1 : 0.6);
  for (let i = 0; i < 8; i++) leaf(plantR, 1170, i + 40, i % 2 ? -1 : -0.6);
  el(plantL, 'path', { class: 'jh-pot', d: 'M-14 620L104 620L88 486L2 486Z' });
  el(plantR, 'path', { class: 'jh-pot', d: 'M1106 620L1224 620L1216 494L1114 494Z' });

  // The balls: what main has to do. Your clicks, the code, and drawing what is new.
  const glyphs = [
    'M-5 -8L-5 7L-1 3L2 9L5 7L2 1L7 1Z', // a pointer
    'M-4 -6L-9 0L-4 6M4 -6L9 0L4 6', // the brackets of the code
    'M-7 7L-5.5 1.5L4 -8L8 -4L-1.5 5.5Z', // a pencil
  ];
  const ballsLayer = $('.jh-balls');
  const balls: Ball[] = glyphs.map((d, i) => {
    const g = el(ballsLayer, 'g', { class: `jh-ball jh-ball-${i}` });
    el(g, 'circle', { class: 'jh-ball-fill', r: BALL_R });
    el(g, 'ellipse', { class: 'jh-ball-hi', cx: -5, cy: -6, rx: 6, ry: 4 });
    el(g, 'path', { class: i === 1 ? 'jh-ball-glyph jh-ball-glyph-line' : 'jh-ball-glyph', d });
    return {
      g,
      offset: i / 3,
      mode: 'juggle' as BallMode,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      spin: 0,
      angle: 0,
      fromX: 0,
      fromY: 0,
      p: 0,
      pick: -1,
    };
  });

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
    warmL: spring(0, 120, 12),
    warmR: spring(0, 120, 12),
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
  /** Where the worker and the door are: it depends on the set (see `frame`). */
  let set = SETS.home;
  let juggling = juggles;
  /** Main salta de festejo: al caer no suelta las pelotas (acaba de no soltar nada). */
  let cheering = false;
  let jt = 0;
  let workerIn = startsIn;
  let workerBusy = false;
  /** From the hit until he puts the box down: main answers nobody, touches just get noted. */
  let busy = false;
  /** Everything is coming to rest before the page blocks: see `still`. */
  let settling = false;
  let faceLocked = 0;
  let pointer: { x: number; y: number; at: number } | null = null;
  let lookAt: { x: number; y: number } | null = null;
  let workerLookAt: { x: number; y: number } | null = null;
  let reaction: gsap.core.Timeline | null = null;
  let workerTl: gsap.core.Timeline | null = null;
  let jitter: gsap.core.Tween | null = null;
  let sparkCall: gsap.core.Tween | null = null;
  let drag: { id: number; x0: number; y0: number; active: boolean } | null = null;
  let lastNow = performance.now();
  // Al cargar, los primeros cuadros tardan (se está armando la página): no es el
  // congelamiento que la escena quiere mostrar, así que no se marca en rojo.
  let ignoreGapsUntil = lastNow + 1200;
  let ecgAcc = 0;
  let beat = 0;
  const ecg: { y: number; dead: boolean }[] = Array.from({ length: ECG_N }, () => ({
    y: 150,
    dead: false,
  }));

  // Las animaciones sueltas no se guardan: al desmontar se matan todas las de la
  // escena de una vez (ver destroy). Así una escena que vive horas no acumula nada.
  const add = <T>(make: () => T): T => make();
  let blinkCall: gsap.core.Tween | null = null;
  let ledCall: gsap.core.Tween | null = null;

  gsap.set(worker.pose, { autoAlpha: startsIn ? 1 : 0 });
  // El origen (los pies del bloque) se fija UNA vez: volver a pasarle svgOrigin a
  // un elemento ya movido hace que GSAP lo "compense" y lo corra de lugar.
  gsap.set([block, letter], { autoAlpha: 0, svgOrigin: '0 0' });
  gsap.set([main.held, cord, doneMark], { autoAlpha: 0 });
  gsap.set([...main.lids, ...worker.lids], { transformOrigin: '50% 50%' });
  gsap.set([...main.brows, ...worker.brows], { transformOrigin: '50% 50%' });
  gsap.set(main.mouth, { transformOrigin: '50% 50%' });
  if (!juggles) gsap.set(ballsLayer, { autoAlpha: 0 });
  label();

  const mainX = () => MAIN_AT.x + r.x.x;
  /**
   * Desde dónde cae el bloque: arriba de lo que se ve. En una pantalla alta y
   * angosta la sala sigue mucho hacia arriba; desde un punto fijo, el bloque
   * aparecía de la nada en medio de la pared.
   */
  const skyY = () => Math.min(-6, svg.viewBox.baseVal.y - 120);
  const handsCenter = () => ({ x: mainX() + 2, y: FLOOR_Y + HAND_Y - alto });
  const tray = createTray($('.jh-tray'), calm, handsCenter);

  // ── Vida ──
  if (!calm) {
    add(() => [
      gsap.to(main.body, {
        scaleY: 1.022,
        scaleX: 0.99,
        svgOrigin: '0 0',
        duration: 1.1,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
      }),
      gsap.to(worker.body, {
        scaleY: 1.03,
        scaleX: 0.988,
        svgOrigin: '0 0',
        duration: 0.9,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
      }),
    ]);
    const blink = () => {
      const lids = [...(faceLocked ? [] : main.lids), ...(workerBusy ? [] : worker.lids)];
      // Not while main is busy: the page could block with the worker's eyes closed.
      if (lids.length && !busy) {
        add(() =>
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

  // ── Malabar ──
  const juggleAt = (ball: Ball) => {
    const c = handsCenter();
    // Sin movimiento las pelotas quedan en su lugar del arco (el reloj sigue).
    const p = jugglePoint((calm ? 0 : jt) * JUGGLE_RATE + ball.offset, 95, 190);
    return { x: c.x + p.x, y: c.y + p.y };
  };
  const dropBalls = () => {
    if (!juggling) return;
    juggling = false;
    cue({ kind: 'spill' });
    // Off to the sides, each one the way it was going: the box is going to land in the middle.
    const middle = mainX();
    balls.forEach((b, i) => {
      b.mode = 'fall';
      b.vx = (b.x < middle ? -1 : 1) * (230 + i * 70) - (b.x - middle) * 0.9;
      b.vy = -120 - seeded(i * 3) * 140;
      b.spin = (seeded(i + 5) - 0.5) * 720;
      if (calm) {
        b.mode = 'rest';
        b.x = middle + [-150, 150, 200][i];
        b.y = FLOOR_Y - BALL_R;
      }
    });
  };
  /** Llama a las pelotas de vuelta: cada una sale del piso cuando se cumple su espera. */
  const pickUp = (delay = 0) => {
    balls.forEach((b, i) => {
      if (b.mode === 'juggle' || b.mode === 'return') return;
      b.pick = calm ? 0 : delay + i * 0.22;
    });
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
  /** With the box in his arms he has no hands for anything else. */
  const hold = (on: boolean) => {
    gsap.set(main.held, { autoAlpha: on ? 1 : 0 });
    gsap.set([main.armL, main.armR], { opacity: on ? 0 : 1 });
  };
  const alReposo = () => {
    reaction?.kill();
    reaction = null;
    faceLocked = 0;
    lookAt = null;
    busy = settling = false;
    hold(false);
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
      sparks(p.x, p.y, fx, 4);
    }
    cue({ kind: 'poke', who: 'main', angry: heat >= 4 });
    const words = heat >= 4 ? POKE_ANGRY : ly < -130 ? POKE_HEAD : POKE_BODY;
    // Over the head: on the body, the words covered his face.
    pop(
      clamp(p.x, mainX() - 90, mainX() + 90),
      Math.min(p.y - 30, FLOOR_Y - alto - 262),
      words[Math.floor(seeded(performance.now()) * words.length)],
      '',
      'main',
    );
    if (heat >= 4 && !faceLocked) {
      add(() =>
        gsap
          .timeline()
          .to(main.brows[0], { rotation: 18, y: 4, duration: dur(0.12), overwrite: 'auto' })
          .to(main.brows[1], { rotation: -18, y: 4, duration: dur(0.12), overwrite: 'auto' }, '<')
          .to(main.brows, { rotation: 0, y: 0, duration: dur(0.4) }, '+=1.1'),
      );
    }
    if (heat >= 7 && juggling) {
      heat = 2;
      dropBalls();
      pop(mainX(), FLOOR_Y - 290, '¡se me cae todo!', 'jh-pop-strong');
      pickUp(1.4);
    }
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
  const knockListeners: (() => void)[] = [];
  const knock = () => {
    cue({ kind: 'knock' });
    pop(set.door, 160, '¡toc, toc!', '', 'door');
    if (!calm) {
      gsap.fromTo(
        doorWrap,
        { x: 0 },
        { x: 4, duration: 0.05, yoyo: true, repeat: 5, ease: 'sine.inOut' },
      );
    }
    for (const l of knockListeners) l();
  };

  const touchListeners: ((touch: SceneTouch) => void)[] = [];
  const onDown = (e: PointerEvent) => {
    const p = toSvg(e);
    pointer = { x: p.x, y: p.y, at: performance.now() };
    const target = e.target as Element;
    const touched = (who: Who) => {
      for (const l of touchListeners) l({ who, at: e.timeStamp, x: p.x, y: p.y });
    };
    if (target.closest('.jh-main-pose')) {
      touched('main');
      if (busy) return;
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

  // ── Monitor y reloj (información: corren también sin movimiento) ──
  const ecgPath = (dead: boolean) => {
    let d = '';
    let open = false;
    for (let i = 0; i < ECG_N; i++) {
      const s = ecg[i];
      const x = 656 + i * 2;
      const mine = s.dead === dead || (i > 0 && ecg[i - 1].dead === dead);
      if (mine) {
        d += `${open ? 'L' : 'M'}${x} ${s.y.toFixed(1)}`;
        open = true;
      } else open = false;
    }
    return d;
  };
  const pushEcg = (gapMs: number) => {
    if (gapMs > 90 && performance.now() < ignoreGapsUntil) {
      ecgAcc = 0;
      return;
    }
    const froze = gapMs > 90;
    if (froze) {
      const n = Math.min(ECG_N, Math.round(gapMs / ECG_STEP_MS));
      for (let k = 0; k < n; k++) {
        ecg.push({ y: 140, dead: true });
        ecg.shift();
      }
      ecgAcc = 0;
      led.classList.add('is-dead');
      ledCall?.kill();
      ledCall = gsap.delayedCall(1.6, () => led.classList.remove('is-dead'));
      return;
    }
    ecgAcc += gapMs;
    while (ecgAcc >= ECG_STEP_MS) {
      ecgAcc -= ECG_STEP_MS;
      beat += ECG_STEP_MS;
      const ph = beat % 800;
      const y = ph < 25 ? 104 : ph < 50 ? 162 : ph < 75 ? 132 : 140 + (seeded(beat) - 0.5) * 2;
      ecg.push({ y, dead: false });
      ecg.shift();
    }
  };
  const clock = () => {
    const d = new Date();
    const s = d.getSeconds();
    const ms = d.getMilliseconds();
    const tickIn = calm ? 1 : Math.min(1, ms / 120);
    const sec = (s - 1 + tickIn) * 6;
    secHand.setAttribute('transform', `rotate(${sec})`);
    minHand.setAttribute('transform', `rotate(${(d.getMinutes() + s / 60) * 6})`);
    hourHand.setAttribute(
      'transform',
      `rotate(${((d.getHours() % 12) + d.getMinutes() / 60) * 30})`,
    );
  };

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

  const tick = () => {
    const now = performance.now();
    const gapMs = now - lastNow;
    lastNow = now;
    const dt = Math.min(gapMs / 1000, MAX_STEP);
    if (!bare) {
      pushEcg(gapMs);
      ecgLive.setAttribute('d', ecgPath(false));
      ecgDead.setAttribute('d', ecgPath(true));
      clock();
    }
    heat = Math.max(0, heat - dt * 0.45);

    if (!calm) {
      if (now > windUntil) windTarget = 0.1;
      wind += (windTarget - wind) * Math.min(1, dt * (windTarget > wind ? 6 : 1.1));
      if (!bare) {
        const t = now / 1000;
        const a = Math.sin(t * (1.4 + wind * 7)) * (0.7 + wind * 2.4) + (wind - 0.1) * windDir * 5;
        front.setAttribute(
          'transform',
          `translate(600 572) skewX(${(-a).toFixed(2)}) translate(-600 -572)`,
        );
      }
      r.lamp.t = (wind - 0.1) * windDir * 4;

      // Los accesorios siguen la velocidad del cuerpo, no su posición.
      r.crown.t = clamp(-r.rot.v * 0.14 - r.sq.v * 2, -40, 40);
      r.head.t = clamp(-r.rot.x * 0.35, -14, 14);
      r.hat.t = clamp(-r.wrot.v * 0.14 - r.wsq.v * 2, -36, 36);
      r.whead.t = clamp(-r.wrot.x * 0.35, -14, 14);
      if (juggling && !faceLocked) {
        const bob = Math.sin(jt * JUGGLE_RATE * Math.PI * 6);
        r.armL.t = bob * 10;
        r.armR.t = -bob * 10;
      } else if (!faceLocked) {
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
          const cheer = cheering;
          cheering = false;
          if (hit > 700 && juggling && !cheer) {
            dropBalls();
            pop(mainX(), FLOOR_Y - 290, '¡mis tareas!', 'jh-pop-strong');
            pickUp(1.2);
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

    // Escribir transformaciones.
    const sq = clamp(r.sq.x, -0.24, 0.24);
    main.lift.setAttribute('transform', `translate(${r.x.x.toFixed(2)} ${(-alto).toFixed(2)})`);
    main.all.setAttribute(
      'transform',
      `rotate(${r.rot.x.toFixed(2)}) skewX(${r.skew.x.toFixed(2)}) scale(${(1 + sq * 0.82).toFixed(4)} ${(1 - sq).toFixed(4)})`,
    );
    main.headSpring.setAttribute('transform', `rotate(${r.head.x.toFixed(2)} 0 50)`);
    main.armL.setAttribute('transform', `rotate(${r.armL.x.toFixed(2)})`);
    main.armR.setAttribute('transform', `rotate(${r.armR.x.toFixed(2)})`);
    main.crown.setAttribute('transform', `rotate(${r.crown.x.toFixed(2)} 0 4)`);
    const shadow = clamp(1 - alto / 320, 0.4, 1);
    main.contact.setAttribute(
      'transform',
      `translate(${r.x.x.toFixed(2)} 0) scale(${(shadow * (1 + sq * 0.6)).toFixed(3)} ${shadow.toFixed(3)})`,
    );
    const wsq = clamp(r.wsq.x, -0.3, 0.3);
    worker.all.setAttribute(
      'transform',
      `rotate(${r.wrot.x.toFixed(2)}) scale(${(1 + wsq * 0.82).toFixed(4)} ${(1 - wsq).toFixed(4)})`,
    );
    worker.headSpring.setAttribute('transform', `rotate(${r.whead.x.toFixed(2)} 0 40)`);
    worker.armL.setAttribute('transform', `rotate(${r.warmL.x.toFixed(2)})`);
    worker.armR.setAttribute('transform', `rotate(${r.warmR.x.toFixed(2)})`);
    worker.hat.setAttribute('transform', `rotate(${r.hat.x.toFixed(2)} 0 8)`);
    lamp.setAttribute('transform', `rotate(${r.lamp.x.toFixed(2)} 470 0)`);
    pool.setAttribute('cx', (470 + Math.sin((r.lamp.x * Math.PI) / 180) * 492).toFixed(1));

    // Mirada: hacia lo que pasa o hacia el puntero.
    const recent = pointer && now - pointer.at < 2500 ? pointer : null;
    const mainEyes = { x: mainX() + 14, y: FLOOR_Y - 140 - alto };
    gaze(
      main.pupils,
      mainEyes,
      lookAt ?? recent ?? (workerBusy ? { x: set.worker, y: 300 } : null),
      7,
    );
    gaze(worker.pupils, { x: set.worker + 10, y: FLOOR_Y - 96 }, workerLookAt ?? recent, 5);

    // Pelotas.
    // El reloj del malabar corre también sin movimiento: cada vuelta es algo
    // que main atiende y el panel de hilos lo anota (las pelotas no se mueven).
    const jtBefore = jt;
    if (juggling) jt += dt;
    for (const [i, b] of juggles ? balls.entries() : []) {
      if (b.pick >= 0 && (b.mode === 'fall' || b.mode === 'rest')) {
        b.pick -= dt;
        if (b.pick <= 0) {
          b.pick = -1;
          b.mode = 'return';
          b.fromX = b.x;
          b.fromY = b.y;
          b.p = 0;
        }
      }
      if (b.mode === 'juggle') {
        // La pelota llega a la mano cuando su vuelta pasa por la mitad.
        const lap = (t: number) => Math.floor(t * JUGGLE_RATE + b.offset - 0.5);
        if (juggling && lap(jt) > lap(jtBefore)) {
          for (const l of juggleListeners) l(i as JuggleBall);
        }
        const p = juggleAt(b);
        b.x = p.x;
        b.y = p.y;
      } else if (b.mode === 'fall') {
        b.vy += GRAVITY * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle += b.spin * dt;
        if (b.y > FLOOR_Y - BALL_R) {
          b.y = FLOOR_Y - BALL_R;
          b.vy *= -0.36;
          b.vx *= 0.7;
          b.spin *= 0.6;
          if (Math.abs(b.vy) < 60) {
            b.vy = 0;
            b.mode = 'rest';
          }
        }
        b.x = clamp(b.x, 300, 900);
      } else if (b.mode === 'return') {
        b.p = calm ? 1 : Math.min(1, b.p + dt / 0.45);
        const target = juggleAt(b);
        const e = 1 - (1 - b.p) * (1 - b.p);
        b.x = b.fromX + (target.x - b.fromX) * e;
        b.y = b.fromY + (target.y - b.fromY) * e - Math.sin(b.p * Math.PI) * 90;
        if (b.p >= 1) {
          b.mode = 'juggle';
          b.angle = 0;
        }
      }
      b.g.setAttribute(
        'transform',
        `translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) rotate(${b.angle.toFixed(1)})`,
      );
    }
    if (juggles && !juggling && balls.every((b) => b.mode === 'juggle')) juggling = true;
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
    if (on) stop();
    else start();
  };
  // Pestaña oculta: el navegador frena los cuadros, pero eso no es main congelado.
  const onVisibility = () => {
    lastNow = performance.now();
    ignoreGapsUntil = lastNow + 300;
  };
  document.addEventListener('visibilitychange', onVisibility);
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
          balls.every((b) => b.mode === 'juggle' || b.mode === 'rest') &&
          !fx.childElementCount;
        if (!calm && !quiet && performance.now() < end) {
          gsap.delayedCall(0.03, look);
          return;
        }
        settling = false;
        for (const layer of [fx, fxFloor, fxWall]) {
          gsap.killTweensOf(Array.from(layer.children));
          layer.replaceChildren();
        }
        for (const b of balls) {
          if (b.mode !== 'fall') continue;
          b.mode = 'rest';
          b.y = FLOOR_Y - BALL_R;
        }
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
          .timeline({ onComplete: () => void still().then(resolve) })
          .set(cord, { autoAlpha: 0 })
          .set(block, {
            autoAlpha: 1,
            x,
            y: calm ? BLOCK_ON_MAIN : (from ?? skyY()),
            rotation: from === null ? -4 : 0,
            scale: 1,
          })
          .call(
            () => {
              cue({ kind: 'fall' });
              // He sees it coming and lets go of everything else.
              dropBalls();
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
          .to(
            block,
            {
              y: BLOCK_ON_MAIN,
              rotation: from === null ? 2 : 0,
              duration: dur(0.34),
              ease: 'power2.in',
            },
            dur(0.12),
          )
          .call(() => {
            busy = true;
            shadow.remove();
            if (!calm) {
              r.sq.v += 6;
              r.crown.v += 420;
              r.head.v += 120;
            }
            dust(x, FLOOR_Y, 9, 110);
            impacto(x, BLOCK_ON_MAIN, 0.6);
            pop(x + 150, BLOCK_ON_MAIN - 20, '¡PUM!', 'jh-pop-strong', undefined, 0.2);
          })
          .to(main.lids, { scaleY: 0.35, duration: dur(0.05) }, '<')
          .to(block, { scaleY: 0.9, scaleX: 1.06, duration: dur(0.06), ease: 'power2.out' }, '<')
          // He takes it down into his arms and gets to work. From here on it is drawn as a part
          // of him, and he only has eyes for it.
          .to(block, {
            x: x + HELD.x,
            y: HELD.y,
            rotation: 0,
            scale: heldScale,
            duration: dur(0.22),
            ease: 'power2.in',
          })
          .call(() => {
            hold(true);
            gsap.set(block, { autoAlpha: 0 });
            lookAt = { x: x + 40, y: FLOOR_Y + 260 };
            cue({ kind: 'hold' });
            settling = true;
          })
          .to(main.lids, { scaleY: 1, duration: dur(0.08) }, '<')
          .to(main.mouthO, { attr: { ry: 0.1 }, duration: dur(0.08) }, '<')
          .to(main.mouth, { opacity: 1, scaleX: 0.55, scaleY: 0.4, duration: dur(0.08) }, '<')
          .to(main.brows[0], { rotation: 15, y: 4, duration: dur(0.12) }, '<')
          .to(main.brows[1], { rotation: -15, y: 4, duration: dur(0.12) }, '<');
      });
    });

  const thaw = (): Promise<void> =>
    new Promise((done) => {
      const x = mainX();
      cue({ kind: 'thaw' });
      busy = false;
      hold(false);
      lookAt = null;
      mouthNormal();
      add(() => {
        gsap.killTweensOf(block);
        reaction = gsap
          .timeline()
          .set(block, {
            autoAlpha: 1,
            x: x + HELD.x,
            y: HELD.y,
            rotation: 0,
            scale: heldScale,
          })
          .to(main.brows, { y: 0, rotation: 0, duration: dur(0.15) }, 0)
          // Down on the floor and out of the way: done.
          .to(block, { x: x - 186, duration: dur(0.42), ease: 'power1.inOut' }, 0)
          .to(block, { y: FLOOR_Y - 46, duration: dur(0.2), ease: 'power2.out' }, 0)
          .to(
            block,
            {
              y: FLOOR_Y + 28,
              rotation: -7,
              scale: 0.86,
              duration: dur(0.22),
              ease: 'power2.in',
            },
            dur(0.2),
          )
          .call(() => {
            dust(x - 186, FLOOR_Y + 20, 6, 70);
            impacto(x - 186, FLOOR_Y, 0.25);
          })
          .set(doneMark, { autoAlpha: 1 })
          .fromTo(
            doneIn,
            { scale: calm ? 1 : 0.2, transformOrigin: '50% 50%' },
            { scale: 1, duration: dur(0.25), ease: 'back.out(2.4)' },
          )
          .call(() => {
            faceLocked = 0;
            pickUp(0.1);
            done();
          });
        // With no room for it at his side, it doesn't stay in the way.
        if (set !== SETS.wide) reaction.to(block, { autoAlpha: 0, duration: dur(0.3) }, '+=1');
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
        svgOrigin: '1014 194',
        duration: dur(0.25),
        ease: 'power2.out',
      })
      .set(worker.rig, { x: doorDx, y: -58, scale: 0.78, svgOrigin: '0 0' })
      .to(worker.pose, { autoAlpha: 1, duration: dur(0.15) })
      .call(() => pop(set.door - 34, 150, '¡voy!', '', 'door'));
    // Dos saltos hasta su lugar, bajando del umbral al piso.
    tl.to(worker.rig, { x: doorDx * 0.5, y: -110, duration: dur(0.17), ease: 'power2.out' })
      .to(worker.rig, {
        y: -30,
        scale: 0.9,
        svgOrigin: '0 0',
        duration: dur(0.17),
        ease: 'power2.in',
      })
      .call(() => {
        if (!calm) r.wsq.v += 5;
      })
      .to(worker.rig, { x: doorDx * 0.15, y: -80, duration: dur(0.16), ease: 'power2.out' })
      .to(worker.rig, {
        x: 0,
        y: 0,
        scale: 1,
        svgOrigin: '0 0',
        duration: dur(0.17),
        ease: 'power2.in',
      })
      .call(() => {
        if (!calm) r.wsq.v += 6;
        dust(set.worker, FLOOR_Y, 7, 70);
        impacto(set.worker, FLOOR_Y, 0.4);
      })
      .to(
        door,
        { scaleX: 1, svgOrigin: '1014 194', duration: dur(0.3), ease: 'back.out(1.6)' },
        '+=0.05',
      );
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
          svgOrigin: '1014 194',
          duration: dur(0.25),
          ease: 'power2.out',
        })
        .to(worker.rig, { x: doorDx * 0.5, y: -90, duration: dur(0.2), ease: 'power2.out' })
        .to(worker.rig, {
          x: doorDx,
          y: -58,
          scale: 0.78,
          svgOrigin: '0 0',
          duration: dur(0.2),
          ease: 'power2.in',
        })
        .to(worker.pose, { autoAlpha: 0, duration: dur(0.15) })
        .to(door, { scaleX: 1, svgOrigin: '1014 194', duration: dur(0.3), ease: 'back.out(1.6)' })
        .set(worker.rig, { x: 0, y: 0, scale: 1, svgOrigin: '0 0' });
    });

  const handToWorker = (load?: Load): Promise<void> =>
    new Promise((resolve) => {
      label(load);
      hanging = null;
      svg.classList.remove('jh-hanging');
      gsap.set([cord, doneMark], { autoAlpha: 0 });
      // Si todavía estaba entrando, termina de entrar de una.
      entering?.progress(1);
      workerTl?.kill();
      reaction?.kill();
      reaction = null;
      workerBusy = true;
      const tl = add(() => gsap.timeline({ onComplete: resolve }));
      workerTl = tl;
      enterDoor(tl);
      // Levanta los brazos y ataja el cálculo.
      tl.call(() => {
        r.warmL.t = calm ? 0 : 160;
        r.warmR.t = calm ? 0 : -160;
        if (calm) {
          r.warmL.x = 160;
          r.warmR.x = -160;
        }
        workerLookAt = { x: set.worker, y: 0 };
      })
        .set(block, {
          autoAlpha: 1,
          x: set.worker,
          y: calm ? BLOCK_ON_WORKER : skyY(),
          rotation: 3,
          scale: 1,
        })
        .to(worker.brows, { y: -5, duration: dur(0.12) })
        .to(
          block,
          { y: BLOCK_ON_WORKER, rotation: 0, duration: dur(0.32), ease: 'power2.in' },
          '+=0.08',
        )
        .call(() => {
          if (!calm) {
            r.wsq.v += 5;
            r.hat.v += 200;
          }
          impacto(set.worker, BLOCK_ON_WORKER, 0.35);
          cue({ kind: 'catch' });
          pop(set.worker - 124, BLOCK_ON_WORKER + 52, '¡la tengo!', '', 'worker');
          workerLookAt = null;
        })
        .to(block, { scaleY: 0.92, scaleX: 1.05, duration: dur(0.06) }, '<')
        .to(block, { scaleY: 1, scaleX: 1, duration: dur(0.14), ease: 'back.out(2)' })
        .to(worker.brows[0], { rotation: 16, y: 3, duration: dur(0.12) })
        .to(worker.brows[1], { rotation: -16, y: 3, duration: dur(0.12) }, '<')
        .call(() => {
          if (calm) return;
          // Mientras calcula: el bloque tiembla y suelta chispas, y main sigue jugando.
          jitter = gsap.to(block, {
            x: set.worker + 3,
            duration: 0.05,
            yoyo: true,
            repeat: -1,
            ease: 'sine.inOut',
          });
          const spark = () => {
            sparks(
              set.worker + (seeded(performance.now()) - 0.5) * 120,
              BLOCK_ON_WORKER - 70,
              fx,
              3,
            );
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
  };
  const armsDown = () => {
    r.warmL.t = 0;
    r.warmR.t = 0;
    if (calm) {
      r.warmL.x = 0;
      r.warmR.x = 0;
    }
  };

  const deliver = (label: string): Promise<void> =>
    new Promise((done) => {
      stopWork();
      workerTl?.kill();
      const hc = handsCenter();
      const startY = BLOCK_ON_WORKER - 56;
      add(() => {
        workerTl = gsap
          .timeline({
            onComplete: () => {
              workerBusy = false;
              done();
            },
          })
          .to(block, {
            x: set.worker,
            scale: 0,
            autoAlpha: 0,
            duration: dur(0.22),
            ease: 'back.in(2)',
          })
          // The answer goes in a letter: up there for a moment, to be read, and then to main.
          .set(letter, { autoAlpha: 1, x: set.worker, y: startY, scale: 0.2 }, '<0.1')
          .to(letter, { scale: 1.3, duration: dur(0.22), ease: 'back.out(2.4)' })
          .call(() => {
            cue({ kind: 'deliver' });
            pop(set.worker, startY - 40, label, 'jh-pop-strong', 'worker', 1.1);
            sparks(set.worker, startY, fx, 8);
          })
          .to(worker.brows, { rotation: 0, y: 0, duration: dur(0.2) }, '<')
          .call(armsDown, [], '+=0.35')
          .to(letter, { y: LETTER_Y, scale: 1, duration: dur(0.3), ease: 'power2.in' }, '<')
          .to(letter, { x: hc.x + 70, duration: dur(0.6), ease: 'power1.inOut' })
          .to(letter, { y: LETTER_Y - 26, duration: dur(0.3), ease: 'power1.out' }, '<')
          .to(letter, { y: hc.y, duration: dur(0.3), ease: 'power1.in' }, '>')
          .call(() => {
            if (!calm) {
              r.sq.v += 3;
              r.crown.v += 160;
            }
            sparks(hc.x + 60, hc.y - 20, fx, 6);
          })
          .to(letter, { scale: 0, autoAlpha: 0, duration: dur(0.25), ease: 'power2.in' })
          .call(() => {
            if (!calm) r.wsq.v += 4;
          });
      });
    });

  const fumble = (): Promise<void> =>
    new Promise((done) => {
      stopWork();
      workerTl?.kill();
      add(() => {
        workerTl = gsap
          .timeline({
            onComplete: () => {
              workerBusy = false;
              done();
            },
          })
          .call(armsDown)
          .call(() => cue({ kind: 'fumble' }))
          .to(block, {
            x: set.worker + 120,
            y: FLOOR_Y + 4,
            rotation: 70,
            duration: dur(0.4),
            ease: 'power2.in',
          })
          .call(() => {
            dust(set.worker + 120, FLOOR_Y, 8, 80);
            impacto(set.worker + 120, FLOOR_Y, 0.5);
            pop(set.worker, FLOOR_Y - 220, '¡uy!');
          })
          .to(worker.brows, { rotation: 0, y: 0, duration: dur(0.2) })
          .to(block, { autoAlpha: 0, duration: dur(0.4) }, '+=0.6');
      });
    });

  const workerEnter = (): Promise<void> =>
    new Promise((resolve) => {
      if (workerIn) return resolve();
      const tl = add(() =>
        gsap.timeline({
          onComplete: () => {
            entering = null;
            resolve();
          },
        }),
      );
      entering = tl;
      enterDoor(tl);
    });

  // ── Tablero ──
  const board = (title: string | null, value = '') => {
    boardTitle.textContent = title ?? '';
    boardNum.textContent = value;
    gsap.to(boardG, { autoAlpha: title === null ? 0 : 1, duration: dur(0.2), overwrite: 'auto' });
  };
  const bumpBoard = (value: string) => {
    boardNum.textContent = value;
    if (calm) return;
    gsap.fromTo(
      boardNum,
      { scale: 1.5, transformOrigin: '50% 60%' },
      { scale: 1, duration: 0.3, ease: 'back.out(2.4)', overwrite: 'auto' },
    );
    sparks(BOARD.x, BOARD.y, fxWall, 5);
  };
  const boardValue = (value: string, from?: Who): Promise<void> =>
    new Promise((done) => {
      if (!from || calm) {
        bumpBoard(value);
        return done();
      }
      // El dato sale de las manos de quien lo produjo y vuela hasta el tablero.
      const src =
        from === 'worker'
          ? { x: set.worker - 40, y: FLOOR_Y - 120 }
          : { x: handsCenter().x, y: handsCenter().y - 40 };
      if (from === 'worker') r.warmL.v += 420;
      else r.armL.v += 300;
      const dot = el(fx, 'circle', { class: 'jh-tic', r: 11 });
      add(() =>
        gsap
          .timeline({
            onComplete: () => {
              dot.remove();
              bumpBoard(value);
              done();
            },
          })
          .fromTo(dot, { x: src.x, y: src.y }, { x: BOARD.x, duration: 0.42, ease: 'none' })
          .to(dot, { y: src.y - 200, duration: 0.2, ease: 'power2.out' }, 0)
          .to(dot, { y: BOARD.y, duration: 0.22, ease: 'power2.in' }, 0.2),
      );
    });

  // ── Clics que esperaron en la fila ──
  const queuedClick = (x: number, y: number, label: string): Promise<void> =>
    new Promise((done) => {
      const g = el(fx, 'g', { class: 'jh-queued' });
      el(g, 'circle', { class: 'jh-queued-fill', r: 17 });
      el(g, 'path', { class: 'jh-ball-glyph', d: glyphs[0] });
      pop(x, y - 34, label, '', `late-${Math.round(x)}-${Math.round(y)}`);
      const hc = handsCenter();
      add(() =>
        gsap
          .timeline({
            onComplete: () => {
              g.remove();
              if (!calm) {
                r.sq.v += 2.5;
                r.head.v += (x < hc.x ? 1 : -1) * 90;
              }
              sparks(hc.x, hc.y - 30, fx, 4);
              done();
            },
          })
          .fromTo(
            g,
            { x, y, scale: 0.3, transformOrigin: '50% 50%' },
            { scale: 1, duration: dur(0.22), ease: 'back.out(2.4)' },
          )
          .to(g, { x: hc.x, duration: dur(0.5), ease: 'power1.inOut' }, '+=0.25')
          .to(g, { y: Math.min(y, hc.y) - 120, duration: dur(0.22), ease: 'power2.out' }, '<')
          .to(g, { y: hc.y - 30, scale: 0.6, duration: dur(0.28), ease: 'power2.in' }, '>'),
      );
    });

  const say = (who: Who, text: string, strong = false) => {
    const x = who === 'main' ? mainX() : set.worker;
    const y = who === 'main' ? FLOOR_Y - 300 - alto : FLOOR_Y - 230;
    pop(x, y, text, strong ? 'jh-pop-strong' : '', who);
  };

  const celebrate = (who: Who = 'main') => {
    cue({ kind: 'cheer' });
    say(who, '¡bien!', true);
    if (calm) return;
    if (who === 'worker') {
      r.wsq.v += 7;
      r.hat.v += 460;
      sparks(set.worker, FLOOR_Y - 200, fx, 10);
      return;
    }
    vy = 760;
    alto = Math.max(alto, 1);
    cheering = true;
    r.crown.v += 500;
    sparks(mainX(), FLOOR_Y - 260, fx, 10);
  };

  const markLayer = el(svg, 'g', { class: 'jh-marks' });
  const marks = (spots: readonly { x: number; y: number }[]) => {
    const old = Array.from(markLayer.children);
    gsap.killTweensOf(old);
    gsap.to(old, {
      opacity: 0,
      duration: dur(0.15),
      onComplete: () => old.forEach((mark) => mark.remove()),
    });
    const placed: { x: number; y: number }[] = [];
    spots.slice(0, MAX_MARKS).forEach((spot, i) => {
      // Touches on the same spot spread out: every number has to be readable.
      const at = { x: spot.x, y: spot.y };
      while (placed.some((p) => Math.hypot(p.x - at.x, p.y - at.y) < 30)) {
        at.x += 26;
        at.y -= 14;
      }
      placed.push(at);
      const mark = el(markLayer, 'g', { transform: `translate(${at.x} ${at.y})` });
      const inner = el(mark, 'g');
      el(inner, 'circle', { class: 'jh-mark', r: 16 });
      const number = el(inner, 'text', {
        class: 'jh-mark-text',
        y: 7,
        'text-anchor': 'middle',
      });
      number.textContent = String(i + 1);
      gsap.fromTo(
        inner,
        { scale: 0, transformOrigin: '50% 50%' },
        { scale: 1, duration: dur(0.2), delay: dur(i * 0.09), ease: 'back.out(2.4)' },
      );
    });
  };

  const invite = (on: boolean) => doorWrap.classList.toggle('is-inviting', on);

  const reset = () => {
    stopWork();
    for (const t of [workerTl, entering]) t?.kill();
    workerTl = entering = null;
    alReposo();
    hanging = null;
    svg.classList.remove('jh-hanging');
    workerBusy = false;
    workerLookAt = null;
    workerIn = startsIn;
    armsDown();
    invite(false);
    tray.show(false);
    gsap.killTweensOf([block, letter, worker.rig, worker.pose, door, ...worker.brows]);
    gsap.set([block, letter, cord], { autoAlpha: 0 });
    gsap.set(worker.pose, { autoAlpha: startsIn ? 1 : 0 });
    gsap.set(worker.rig, { x: 0, y: 0, scale: 1, svgOrigin: '0 0' });
    gsap.set(worker.brows, { rotation: 0, y: 0 });
    gsap.set(door, { scaleX: 1, svgOrigin: '1014 194' });
    fx.replaceChildren();
    marks([]);
    lastPop.clear();
    pickUp();
  };

  const toScene = (clientX: number, clientY: number) => {
    const p = new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: p.x, y: p.y };
  };

  // Elementos HTML fijados a un punto de la escena (se recolocan al cambiar el tamaño).
  const pins = new Map<HTMLElement, { x: number; y: number }>();
  const placePins = () => {
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const box = host.getBoundingClientRect();
    for (const [node, at] of pins) {
      const p = new DOMPoint(at.x, at.y).matrixTransform(ctm);
      node.style.transform = `translate(${(p.x - box.left).toFixed(1)}px, ${(p.y - box.top).toFixed(1)}px) scale(${ctm.a.toFixed(4)})`;
    }
  };
  let insets: FrameInsets | null = null;
  let camera: gsap.core.Tween | undefined;
  const viewListeners: (() => void)[] = [];
  const viewChanged = () => {
    placePins();
    for (const l of viewListeners) l();
  };
  const toScreen = (x: number, y: number) => {
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const box = host.getBoundingClientRect();
    const p = new DOMPoint(x, y).matrixTransform(ctm);
    return { x: p.x - box.left, y: p.y - box.top };
  };
  /** Moves the worker, his slab, the door and the tray to where the set says. */
  const furnish = () => {
    const at = `translate(${set.worker} ${WORKER_AT.y})`;
    worker.pose.setAttribute('transform', at);
    $('.jh-slab-worker').setAttribute(
      'transform',
      `translate(${set.worker} ${WORKER_AT.y + 2}) scale(${set === SETS.tall ? 0.72 : 1})`,
    );
    $('.jh-door-at').setAttribute('transform', `translate(${set.door - DOOR_X} 0)`);
    tray.place(set.tray);
  };
  furnish();
  const fit = (pan = false) => {
    if (!insets) return;
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    const { content } = set;
    const x = content.x - (insets.wallLeft ?? 0);
    const wide = content.w + (insets.wallLeft ?? 0) + (insets.wallRight ?? 0);
    const room = Math.max(h - insets.top - insets.bottom, h * 0.2);
    const k = Math.min(w / wide, room / content.h);
    // Centrado en el hueco libre: si sobra alto (un escenario alto y angosto), la
    // pared y el piso se reparten lo que sobra.
    const left = (w - wide * k) / 2;
    const top = insets.top + (room - content.h * k) * 0.5;
    const viewBox = [x - left / k, content.y - top / k, w / k, h / k]
      .map((n) => n.toFixed(2))
      .join(' ');
    camera?.kill();
    if (!pan || calm) {
      svg.setAttribute('viewBox', viewBox);
      viewChanged();
      return;
    }
    // La cámara viaja (no salta): los pins la siguen cuadro a cuadro.
    camera = gsap.to(svg, {
      attr: { viewBox },
      duration: 0.8,
      ease: 'power2.inOut',
      onUpdate: viewChanged,
    });
  };
  const resize = new ResizeObserver(() => {
    fit();
    viewChanged();
  });
  resize.observe(host);
  const pin = (node: HTMLElement, x: number, y: number) => {
    node.classList.add('jh-pin');
    host.appendChild(node);
    pins.set(node, { x, y });
    placePins();
    return () => {
      pins.delete(node);
      node.remove();
    };
  };

  return {
    hang,
    dropOnMain,
    thaw,
    handToWorker,
    deliver,
    fumble,
    workerEnter,
    workerLeave,
    invite,
    onKnock: (listener) => knockListeners.push(listener),
    onTouch: (listener) => touchListeners.push(listener),
    marks,
    tray,
    board,
    boardValue,
    queuedClick,
    celebrate,
    pause,
    reset,
    toScene,
    toScreen,
    onView: (listener) => viewListeners.push(listener),
    onCue: (listener) => cueListeners.push(listener),
    onJuggle: (listener) => juggleListeners.push(listener),
    pin,
    frame: (next, { pan = false, set: name = 'home' } = {}) => {
      insets = next;
      if (set !== SETS[name]) {
        set = SETS[name];
        furnish();
      }
      fit(pan);
      placePins();
    },
    destroy: () => {
      stop();
      destroyed = true;
      resize.disconnect();
      camera?.kill();
      viewListeners.length = 0;
      cueListeners.length = 0;
      juggleListeners.length = 0;
      knockListeners.length = 0;
      touchListeners.length = 0;
      pins.clear();
      gsap.globalTimeline.resume();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      svg.removeEventListener('pointerdown', onDown);
      svg.removeEventListener('pointermove', onMove);
      svg.removeEventListener('pointerup', onUp);
      svg.removeEventListener('pointercancel', onUp);
      svg.removeEventListener('lostpointercapture', onUp);
      svg.removeEventListener('pointerleave', onLeave);
      mainPose.removeEventListener('touchstart', noScroll);
      stopWork();
      for (const t of [blinkCall, ledCall, reaction, workerTl, entering]) t?.kill();
      gsap.killTweensOf(Array.from(svg.querySelectorAll('*')));
      host.innerHTML = '';
    },
  };
}
