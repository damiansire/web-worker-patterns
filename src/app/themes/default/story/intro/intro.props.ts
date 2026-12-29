import gsap from 'gsap';
import type { View } from '../level/level.layout';
import type { Scene } from '../scene/scene';
import { clamp, seeded } from '../scene/scene.physics';
import { SETS } from '../scene/scene.sets';
import { svgEl } from '../scene/scene.svg';
import type { Card } from './intro.desk';

export interface Point {
  x: number;
  y: number;
}

/**
 * What the entry level adds to the scene, drawn inside its same SVG: the thread, the sheet of
 * code, and main working at his tray. Main himself, the room and the box are the scene's; here
 * he only gets longer arms and somewhere to look at.
 */
export interface IntroProps {
  /** What there is on the set. What was there before goes away. */
  put(what: 'yarn' | 'sheet' | 'desk' | 'turn'): void;
  /** Main moved: the ball of thread, tied to him, jumps. */
  tug(): void;
  /**
   * Something on the set was touched, and it says the same as a button: the ball of thread, or
   * the sheet (tapped, or dragged up to main).
   */
  onAnswer(listener: (answer: 'greet' | 'code') => void): void;
  /** Main reads the sheet, line by line. Resolves when he is done. */
  read(): Promise<void>;
  /** A card flies from `from` (on the screen) to the tray. Resolves right above its place. */
  fall(card: Omit<Card, 'id'>, from: Point | null): Promise<void>;
  /** The cards that wait, in order. */
  wait(tray: readonly Card[]): void;
  /** Main takes a card out of the tray, looks at it and does it. `pace` stretches it. */
  take(card: Card, left: readonly Card[], pace: number): Promise<void>;
  /** He stamps it. Resolves with the hit. */
  stamp(pace: number): Promise<void>;
  /** It goes to the pile of the ones that are done. */
  putAway(pace: number): Promise<void>;
  /** Nothing to do: hands down, and he looks at you. */
  rest(): void;
  /**
   * He calls you with what he has in his hand: he stamps the glass of your screen. False if he has
   * no stamp now: then his hands are the ones of the scene.
   */
  stampGlass(): boolean;
  /** Whether his hands are free for all this: with the box in his arms, they are not. */
  hands(free: boolean): void;
  /** His thread goes around him with each card: to his hands, back to the tray, and its name. */
  turn(part: 'take' | 'back' | 'name'): Promise<void>;
  /** The big stamp of the end. */
  seal(): void;
  /**
   * The door opens a bit, and two eyes under a helmet look out: somebody lives there. If it was
   * knocked at, it takes a moment to be heard.
   */
  peek(knocked?: boolean): void;
  /** From the units of the drawing to the screen. */
  onScreen(at: Point): Point;
  /** Puts everything where it goes in that view. */
  place(view: View): void;
  /** Everything off the set, at once. */
  reset(): void;
  destroy(): void;
}

/** What each piece of a line of code is: it gives it its color. */
type TokenKind = 'kw' | 'var' | 'op' | 'num' | 'obj' | 'prop' | 'fn' | 'str';
const CODE: readonly (readonly (readonly [TokenKind, string])[])[] = [
  [
    ['kw', 'let'],
    ['var', ' likes'],
    ['op', ' = '],
    ['num', '0'],
  ],
  [
    ['var', 'likes'],
    ['op', ' = '],
    ['var', 'likes'],
    ['op', ' + '],
    ['num', '1'],
  ],
  [
    ['obj', 'corazon'],
    ['op', '.'],
    ['prop', 'texto'],
    ['op', ' = '],
    ['var', 'likes'],
  ],
  [
    ['obj', 'console'],
    ['op', '.'],
    ['fn', 'log'],
    ['op', '('],
    ['str', "'listo'"],
    ['op', ')'],
  ],
];
const LINE_S = 0.65;

/** Where things go in each view, in units of the drawing. */
interface Spots {
  yarn: Point;
  plate: Point & { w: number };
  sheet: { home: Point; read: Point };
  pile: Point;
  /** The turn he takes with each card: a ring on the floor, around him, that starts at the tray. */
  ring: Point & { rx: number; ry: number };
  name: Point;
  seal: Point & { r: number };
}
export const SPOTS: Readonly<Record<View, Spots>> = {
  wide: {
    yarn: { x: 700, y: 480 },
    plate: { x: 905, y: 480, w: 226 },
    sheet: { home: { x: 992, y: 258 }, read: { x: 780, y: 258 } },
    pile: { x: 374, y: 548 },
    ring: { x: 514, y: 506, rx: 176, ry: 62 },
    name: { x: 514, y: 552 },
    seal: { x: 808, y: 250, r: 104 },
  },
  tall: {
    yarn: { x: 660, y: 476 },
    plate: { x: 752, y: 543, w: 262 },
    // Under the "?" and what hangs from it, that on a short phone would go over the first lines.
    sheet: { home: { x: 742, y: 468 }, read: { x: 716, y: 296 } },
    // The finished box takes the place on his other side.
    pile: { x: 462, y: 554 },
    ring: { x: 520, y: 506, rx: 150, ry: 56 },
    name: { x: 766, y: 476 },
    seal: { x: 656, y: 276, r: 80 },
  },
};

/** The card main is working on: in front of his chest, beside his name. */
const WORK: Point = { x: 526, y: 436 };
const CARD = { w: 36, h: 48 };
/** Where he stamps the glass: at his side, where there is nothing to read. */
const GLASS: Point = { x: 386, y: 484 };
/** In the tray, in its units: where the first card goes, how far the next one, and how many fit. */
const SLOT = { x: -92, step: 37, y: -50, fit: 6 };
/** A card enters the tray from this much above. */
const DROP = 62;
const PILE_STEP = 5;
const PILE_MAX = 9;

const HEART =
  'M0 12C-17 -1 -20 -10 -15 -17C-11 -22 -3 -21 0 -14C3 -21 11 -22 15 -17C20 -10 17 -1 0 12Z';
/** A hand with its finger up: main was touched. */
const FINGER =
  'M-3 -15a3.4 3.4 0 0 1 6.8 0V-3l8 2q4 1.4 3.4 5.6L13 13Q12 16 8.600 16H-2Q-5 16 -7 13L-12.500 4.500Q-14 1.500 -11 0.500Q-9 0 -7 2L-3 6Z';
const CHECK = 'M-7 0.500L-2 6L8 -6';
const YARN_LINES = 'M-26 -10C-8 -22 14 -22 26 -8M-28 6C-6 -8 18 -6 28 8M-18 22C0 10 16 12 22 20';

/** The hole of the door, as the scene draws it, and how much of the door is left when it is ajar. */
const HOLE = { x: 1014, y: 194, width: 122, height: 236 };
const AJAR = 0.36;
/** Whoever looks out waits this far to the side. */
const ASIDE = 84;

/** Main's arms, as the scene draws them, in his own units. */
const ARMS = {
  l: { shoulder: [-80, -96], elbow: [-96, -86, -102, -74], hand: [-93, -60] },
  r: { shoulder: [84, -96], elbow: [100, -86, 106, -74], hand: [97, -60] },
} as const;

interface Arm {
  side: 'l' | 'r';
  ink: SVGPathElement;
  skin: SVGPathElement;
  /** What it holds goes here, over the arm and under the hand. */
  grip: SVGGElement;
  hand: SVGCircleElement;
  /** Where the hand is, and how much of a long arm it is (0: the one he always has). */
  x: number;
  y: number;
  reach: number;
  resting: boolean;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function createProps(
  host: HTMLElement,
  /** An SVG over the whole set, in pixels: what flies goes above "tu página". */
  air: SVGSVGElement,
  scene: Scene,
  calm: boolean,
): IntroProps {
  const svg = host.querySelector('svg') as SVGSVGElement;
  const $ = (sel: string) => svg.querySelector(sel) as SVGGElement;
  const layer = (name: string, before?: Element) => {
    const g = svgEl(svg, 'g', { class: name });
    before?.parentNode!.insertBefore(g, before);
    return g;
  };
  const back = layer('in-back', $('.jh-main-pose'));
  const floor = layer('in-floor', $('.jh-tray'));
  // Inside the tray, between its back and its front: a hand can go in for a card.
  const waiting = layer('in-waiting', $('.jh-tray-front'));
  const bench = layer('in-bench', $('.jh-tray-front'));
  const front = layer('in-front');

  const rig = $('.jh-main-rig');
  const body = $('.jh-main-all');
  const pupils = Array.from(svg.querySelectorAll<SVGGElement>('.jh-main-head .jh-pupil'));

  const answers: Parameters<IntroProps['onAnswer']>[0][] = [];
  const answer = (id: 'greet' | 'code') => {
    for (const listener of answers) listener(id);
  };

  let view: View = 'wide';
  let spots = SPOTS.wide;
  let tray = SETS.wide.tray;
  let what: Parameters<IntroProps['put']>[0] | null = null;

  /** Everything here moves with this: without motion, the same steps in the same time. */
  const go = (target: gsap.TweenTarget, vars: gsap.TweenVars, seconds: number) =>
    new Promise<void>((done) => {
      if (calm) {
        gsap.set(target, vars);
        gsap.delayedCall(seconds, done);
      } else {
        gsap.to(target, { ...vars, duration: seconds, overwrite: 'auto', onComplete: done });
      }
    });
  const pause = (seconds: number) => new Promise<void>((done) => gsap.delayedCall(seconds, done));
  const popIn = (piece: Element) => {
    gsap.fromTo(
      piece,
      { opacity: 0, scale: calm ? 1 : 0.8, transformOrigin: '50% 50%' },
      { opacity: 1, scale: 1, duration: calm ? 0 : 0.3, ease: 'back.out(1.8)' },
    );
  };
  const leave = (piece: Element) => {
    gsap.killTweensOf(piece);
    gsap.to(piece, {
      opacity: 0,
      duration: calm ? 0 : 0.25,
      onComplete: () => piece.remove(),
    });
  };

  // ── What main does with the rest of himself ──
  const hop = (height: number) => {
    if (calm) return;
    gsap.fromTo(
      rig,
      { y: 0 },
      { keyframes: { y: [0, -height, 0] }, duration: 0.2 + height / 200, overwrite: 'auto' },
    );
  };
  /** His eyes go there, until they are given back to the scene. */
  const look = (at: Point | null) => {
    for (const pupil of pupils) {
      if (!at) {
        pupil.style.removeProperty('transform');
        continue;
      }
      const dx = at.x - 484;
      const dy = at.y - 352;
      const far = Math.hypot(dx, dy) || 1;
      const reach = Math.min(7, far / 26);
      pupil.style.transform = `translate(${((dx / far) * reach).toFixed(1)}px, ${((dy / far) * reach).toFixed(1)}px)`;
    }
  };

  /** Two or three words over something that was touched: only the last ones. */
  let lastWord: SVGTextElement | null = null;
  const pop = (at: Point, text: string) => {
    lastWord?.remove();
    const word = svgEl(front, 'text', { class: 'jh-pop', y: at.y, 'text-anchor': 'middle' });
    lastWord = word;
    word.textContent = text;
    // By the side of the room, its edge would cut it.
    const { x, w } = SETS[view].content;
    const half = word.getComputedTextLength() / 2 + 8;
    word.setAttribute('x', String(clamp(at.x, x + half, x + w - half)));
    gsap
      .timeline({ onComplete: () => word.remove() })
      .from(word, { opacity: 0, y: calm ? 0 : 16, duration: calm ? 0 : 0.2 })
      .to(word, { opacity: 0, duration: calm ? 0 : 0.3 }, '+=1.1');
  };
  const bounce = (pieces: readonly Element[]) => {
    if (calm) return;
    const jump = [{ translate: '0 0' }, { translate: '0 -9px' }, { translate: '0 0' }];
    for (const piece of pieces) piece.animate(jump, { duration: 240, easing: 'ease-out' });
  };

  // ── Whoever is behind the door ──
  const door = $('.jh-door');
  const behind = layer('in-behind', door);
  behind.setAttribute('clip-path', 'url(#in-hole)');
  svgEl(svgEl(behind, 'clipPath', { id: 'in-hole' }), 'rect', HOLE);
  const somebody = svgEl(behind, 'g');
  // The worker of the scene himself, leaning on the frame.
  svgEl(somebody, 'g', {
    transform: 'translate(1098 440) rotate(-8) scale(0.94)',
  }).append($('.jh-worker-all').cloneNode(true));
  for (const pupil of somebody.querySelectorAll<SVGGElement>('.jh-pupil')) {
    pupil.style.transform = 'translate(-4px, 2px)';
  }
  gsap.set(somebody, { x: ASIDE });
  let peeking = false;
  let introduced = false;
  const turnDoor = (scaleX: number, seconds: number, ease: string) =>
    go(door, { scaleX, svgOrigin: `${HOLE.x} ${HOLE.y}`, ease }, seconds);
  const peek = async (knocked = false) => {
    if (peeking) return;
    peeking = true;
    if (knocked) await pause(0.25);
    void turnDoor(AJAR, 0.24, 'power2.out');
    await go(somebody, { x: 0, ease: 'back.out(1.5)' }, 0.42);
    // The knock is still over the door.
    if (knocked) await pause(0.6);
    if (!introduced) pop({ x: SETS[view].door, y: 118 }, '¿me llamaron?');
    introduced = true;
    await pause(1.5);
    void go(somebody, { x: ASIDE, ease: 'power2.in' }, 0.24);
    await pause(0.12);
    await turnDoor(1, 0.26, 'back.out(1.6)');
    peeking = false;
  };
  const shutDoor = () => {
    gsap.killTweensOf([door, somebody]);
    gsap.set(door, { scaleX: 1, svgOrigin: `${HOLE.x} ${HOLE.y}` });
    gsap.set(somebody, { x: ASIDE });
    peeking = false;
  };

  // ── The thread and its ball ──
  const drawYarn = (parent: Element, scale: number) => {
    const ball = svgEl(parent, 'g', { transform: `scale(${scale})` });
    svgEl(ball, 'circle', { class: 'in-yarn-ball', r: 30 });
    svgEl(ball, 'path', { class: 'in-yarn-line', d: YARN_LINES });
    return ball;
  };
  const thread = (parent: Element, d: string) => [
    svgEl(parent, 'path', { class: 'in-thread-ink', d }),
    svgEl(parent, 'path', { class: 'in-thread', d }),
  ];
  const plate = (parent: Element, at: Point, w: number, text: string) => {
    const g = svgEl(svgEl(parent, 'g', { transform: `translate(${at.x} ${at.y})` }), 'g');
    svgEl(g, 'rect', { class: 'in-plate', x: -w / 2, y: -23, width: w, height: 46, rx: 12 });
    svgEl(g, 'text', { class: 'in-plate-text', y: 6.5, 'text-anchor': 'middle' }).textContent =
      text;
    return g;
  };
  let yarn: SVGGElement | null = null;
  let yarnBall: SVGGElement | null = null;
  const layYarn = (enter: boolean) => {
    yarn?.remove();
    yarn = svgEl(back, 'g', { class: 'in-yarn' });
    const { yarn: at, plate: sign } = spots;
    svgEl(yarn, 'path', { class: 'in-leader', d: `M${at.x} ${at.y}L${sign.x} ${sign.y}` });
    thread(yarn, `M567 432C617 452 ${at.x - 70} ${at.y + 14} ${at.x - 26} ${at.y + 8}`);
    const place = svgEl(yarn, 'g', { transform: `translate(${at.x} ${at.y})` });
    yarnBall = svgEl(place, 'g');
    svgEl(yarnBall, 'circle', { class: 'in-hit', r: 42 });
    drawYarn(yarnBall, 1);
    yarn.addEventListener('pointerdown', (event) => {
      event.stopPropagation();
      tug();
      answer('greet');
    });
    const sign_ = plate(yarn, sign, sign.w, 'el hilo principal');
    if (enter) {
      gsap.from(yarn, { opacity: 0, duration: calm ? 0 : 0.35 });
      popIn(sign_);
    }
  };
  const tug = () => {
    if (!yarnBall || calm) return;
    gsap.fromTo(
      yarnBall,
      { rotation: 0, y: 0, transformOrigin: '50% 50%' },
      {
        keyframes: { y: [0, -30, 0, -9, 0], rotation: [0, 140, 220, 250, 260] },
        duration: 0.9,
        ease: 'power1.out',
        overwrite: true,
      },
    );
  };

  // ── The sheet of code ──
  let sheet: SVGGElement | null = null;
  let sheetTaken = false;
  const laySheet = () => {
    sheetTaken = false;
    sheet = svgEl(front, 'g', { class: 'in-code' });
    svgEl(sheet, 'rect', { class: 'in-hard', x: -145, y: -85, width: 300, height: 184, rx: 14 });
    svgEl(sheet, 'rect', { class: 'in-paper', x: -150, y: -92, width: 300, height: 184, rx: 14 });
    svgEl(sheet, 'path', {
      class: 'in-paper-tab',
      d: 'M-150 -62V-78Q-150 -92 -136 -92H136Q150 -92 150 -78V-62Z',
    });
    svgEl(sheet, 'text', { class: 'in-paper-title', x: -130, y: -71 }).textContent = 'app.js';
    svgEl(sheet, 'rect', {
      class: 'in-code-mark',
      x: -140,
      width: 280,
      height: 30,
      rx: 8,
      visibility: 'hidden',
    });
    CODE.forEach((line, i) => {
      const text = svgEl(sheet!, 'text', { class: 'in-code-line', x: -128, y: -25 + i * 32 });
      for (const [kind, word] of line) {
        svgEl(text, 'tspan', { class: `in-tok-${kind}` }).textContent = word;
      }
    });
    gsap.set(sheet, { ...spots.sheet.home });
    if (!calm) gsap.from(sheet, { opacity: 0, y: spots.sheet.home.y - 40, duration: 0.4 });
    sheet.addEventListener('pointerdown', grabSheet);
  };
  const toUnits = (event: PointerEvent) => scene.toScene(event.clientX, event.clientY);
  /** Dragged up to main, or just tapped, it is his. Anywhere else, it goes back to its place. */
  const grabSheet = (event: PointerEvent) => {
    event.stopPropagation();
    event.preventDefault();
    const paper = sheet;
    if (!paper || sheetTaken) return;
    gsap.killTweensOf(paper);
    gsap.set(paper, { opacity: 1 });
    paper.setPointerCapture(event.pointerId);
    const start = toUnits(event);
    const from = {
      x: Number(gsap.getProperty(paper, 'x')),
      y: Number(gsap.getProperty(paper, 'y')),
    };
    let far = 0;
    const move = (e: PointerEvent) => {
      const p = toUnits(e);
      far = Math.max(far, Math.hypot(p.x - start.x, p.y - start.y));
      const at = { x: from.x + p.x - start.x, y: from.y + p.y - start.y };
      gsap.set(paper, at);
      look(at);
    };
    const letGo = (e: PointerEvent) => {
      paper.removeEventListener('pointermove', move);
      paper.removeEventListener('pointerup', letGo);
      paper.removeEventListener('pointercancel', letGo);
      const { home, read } = spots.sheet;
      const x = Number(gsap.getProperty(paper, 'x'));
      const y = Number(gsap.getProperty(paper, 'y'));
      const near = Math.hypot(x - read.x, y - read.y) < Math.hypot(x - home.x, y - home.y);
      // The browser took the gesture for something else: nobody handed anything over.
      if (e.type === 'pointerup' && (far < 8 || near)) {
        answer('code');
        return;
      }
      look(null);
      void go(paper, { ...home, ease: 'back.out(1.6)' }, 0.5);
    };
    paper.addEventListener('pointermove', move);
    paper.addEventListener('pointerup', letGo);
    paper.addEventListener('pointercancel', letGo);
  };

  // ── The arms ──
  const makeArm = (side: 'l' | 'r'): Arm => {
    const g = svgEl(arms, 'g');
    return {
      side,
      ink: svgEl(g, 'path', { class: 'jh-arm-ink jh-arm-ink-main' }),
      skin: svgEl(g, 'path', { class: 'jh-arm jh-arm-main' }),
      grip: svgEl(g, 'g'),
      hand: svgEl(g, 'circle', { class: 'jh-main-dark', r: 13 }),
      x: 0,
      y: 0,
      reach: 0,
      resting: true,
    };
  };
  const pile = svgEl(bench, 'g', { class: 'in-pile' });
  const arms = svgEl(bench, 'g');
  const right = makeArm('r');
  const left = makeArm('l');
  const stampTool = svgEl(left.grip, 'g', { class: 'in-stamp' });
  svgEl(stampTool, 'path', { class: 'in-stamp-wood', d: 'M-5 -14H5L8 18H-8Z' });
  svgEl(stampTool, 'circle', { class: 'in-stamp-wood', cy: -19, r: 8.5 });
  svgEl(stampTool, 'rect', { class: 'in-stamp-base', x: -19, y: 15, width: 38, height: 11, rx: 4 });
  svgEl(stampTool, 'rect', { class: 'in-stamp-ink', x: -16, y: 25, width: 32, height: 6, rx: 2 });

  /** The card in his right hand, from the hand. */
  const held = { x: 0, y: 0, scale: 1, turn: 0, card: null as SVGGElement | null };

  /** From main's units to the ones of the drawing: his arms follow every bounce of his. */
  const mainToScene = () => bench.getCTM()!.inverse().multiply(body.getCTM()!);
  const armAt = (m: DOMMatrix, x: number, y: number) => new DOMPoint(x, y).matrixTransform(m);
  let armed = false;
  const draw = () => {
    if (!armed) return;
    const m = mainToScene();
    for (const arm of [right, left]) {
      const { shoulder, elbow, hand } = ARMS[arm.side];
      const s = armAt(m, shoulder[0], shoulder[1]);
      if (arm.resting) {
        const at = armAt(m, hand[0], hand[1]);
        arm.x = at.x;
        arm.y = at.y;
        arm.reach = 0;
      }
      const e1 = armAt(m, elbow[0], elbow[1]);
      const e2 = armAt(m, elbow[2], elbow[3]);
      const dx = arm.x - s.x;
      const dy = arm.y - s.y;
      const far = Math.hypot(dx, dy) || 1;
      const sag = far * 0.16;
      // Straight down, the elbow goes out: an arm, not a pipe.
      const bend = (1 - Math.abs(dx) / far) * far * (arm.side === 'r' ? 0.3 : -0.3);
      const c = [
        mix(e1.x, s.x + dx * 0.35 + bend, arm.reach),
        mix(e1.y, s.y + dy * 0.35 + sag, arm.reach),
        mix(e2.x, s.x + dx * 0.75 + bend, arm.reach),
        mix(e2.y, s.y + dy * 0.75 + sag, arm.reach),
      ].map((n) => n.toFixed(1));
      const d = `M${s.x.toFixed(1)} ${s.y.toFixed(1)}C${c.join(' ')} ${arm.x.toFixed(1)} ${arm.y.toFixed(1)}`;
      arm.ink.setAttribute('d', d);
      arm.skin.setAttribute('d', d);
      arm.hand.setAttribute('cx', arm.x.toFixed(1));
      arm.hand.setAttribute('cy', arm.y.toFixed(1));
      arm.grip.setAttribute('transform', `translate(${arm.x.toFixed(1)} ${arm.y.toFixed(1)})`);
    }
    held.card?.setAttribute(
      'transform',
      `translate(${held.x.toFixed(1)} ${held.y.toFixed(1)}) rotate(${held.turn.toFixed(1)}) scale(${held.scale.toFixed(3)})`,
    );
  };
  const move = (arm: Arm, to: Point, seconds: number, ease = 'power2.inOut') => {
    arm.resting = false;
    return go(arm, { x: to.x, y: to.y, reach: 1, ease }, seconds);
  };
  const lower = (arm: Arm, seconds: number) => {
    if (arm.resting) return;
    const { hand } = ARMS[arm.side];
    const at = armAt(mainToScene(), hand[0], hand[1]);
    void go(arm, { x: at.x, y: at.y, reach: 0, ease: 'power2.inOut' }, seconds).then(
      () => (arm.resting = true),
    );
  };
  const hands = (free: boolean) => {
    stopCalling();
    armed = free;
    svg.classList.toggle('in-armed', free);
    arms.setAttribute('visibility', free ? 'visible' : 'hidden');
    gsap.killTweensOf([right, left]);
    right.resting = left.resting = true;
    draw();
  };

  // ── The cards ──
  /** Drawn around its centre. */
  const drawCard = (parent: Element, { kind, label = '' }: Omit<Card, 'id'>) => {
    const g = svgEl(parent, 'g');
    const { w, h } = CARD;
    svgEl(g, 'rect', { class: 'jh-card', x: -w / 2, y: -h / 2, width: w, height: h, rx: 6 });
    if (kind === 'key') {
      const text = svgEl(g, 'text', { class: 'in-card-text', y: 2, 'text-anchor': 'middle' });
      text.textContent = label;
      if (label.length > 1) text.classList.add('is-small');
    } else {
      svgEl(g, 'path', {
        class: kind === 'heart' ? 'in-card-heart' : 'in-card-finger',
        d: kind === 'heart' ? HEART : FINGER,
        transform: `translate(0 ${kind === 'heart' ? -2 : -5}) scale(0.72)`,
      });
    }
    return g;
  };
  const cards = new Map<number, SVGGElement>();
  const more = svgEl(waiting, 'text', {
    class: 'in-more',
    x: 104,
    y: -82,
    'text-anchor': 'middle',
  });
  let flying = 0;
  const slotX = (i: number) => SLOT.x + Math.min(i, SLOT.fit - 1) * SLOT.step;
  const fromTray = (x: number, y: number): Point => ({
    x: tray.x + x * tray.scale,
    y: tray.y + y * tray.scale,
  });
  const layCards = (list: readonly Card[]) => {
    list.forEach((card, i) => {
      const old = cards.get(card.id);
      const g = old ?? drawCard(waiting, card);
      g.setAttribute('visibility', i < SLOT.fit ? 'visible' : 'hidden');
      if (old) {
        void go(old, { x: slotX(i) }, 0.2);
        return;
      }
      cards.set(card.id, g);
      gsap.set(g, { x: slotX(i), y: calm ? SLOT.y : SLOT.y - DROP });
      if (!calm) gsap.to(g, { y: SLOT.y, duration: 0.34, ease: 'bounce.out' });
    });
    more.textContent = list.length > SLOT.fit ? `+${list.length - SLOT.fit}` : '';
  };

  const flatCard = (i: number) => {
    const g = svgEl(pile, 'g', {
      transform: `translate(${(seeded(i) - 0.5) * 8} ${-Math.min(i, PILE_MAX) * PILE_STEP})`,
    });
    svgEl(g, 'path', { class: 'in-flat-side', d: 'M-30 0V5L0 17L30 5V0L0 12Z' });
    svgEl(g, 'path', { class: 'in-flat', d: 'M-30 0L0 -12L30 0L0 12Z' });
    svgEl(g, 'path', { class: 'in-flat-check', d: 'M-9 0L-3 4L9 -3' });
    return g;
  };
  let done = 0;
  // How many wait, and how many are done. With the box in his arms he doesn't answer.
  const trayEl = $('.jh-tray');
  trayEl.addEventListener('pointerdown', ({ target }) => {
    if (!armed) return;
    if (pile.contains(target as Node)) {
      bounce([pile]);
      pop(
        { x: spots.pile.x + 20, y: spots.pile.y - 74 },
        done === 1 ? '1 hecha' : `${done} hechas`,
      );
      return;
    }
    bounce(Array.from(trayEl.children).filter((piece) => piece !== bench));
    const n = cards.size;
    const wait = n === 1 ? '1 espera' : `${n} esperan`;
    pop({ x: tray.x + 60 * tray.scale, y: tray.y - 100 * tray.scale }, n ? wait : 'está vacía');
  });

  // ── The turn: his thread, around him ──
  /** The half in front of him, and the one behind. Each one with its own ball: only one is seen. */
  interface Half {
    g: SVGGElement;
    lines: SVGPathElement[];
    long: number;
    ball: SVGGElement;
  }
  let ring: { at: number; halves: Half[]; name: SVGGElement | null } | null = null;
  const layRing = (at = 0, named = false) => {
    const { x, y, rx, ry } = spots.ring;
    const half = (parent: Element, from: number): Half => {
      const g = svgEl(parent, 'g');
      const lines = thread(g, `M${x + from * rx} ${y}A${rx} ${ry} 0 0 1 ${x - from * rx} ${y}`);
      const ball = svgEl(g, 'g');
      drawYarn(ball, 0.55);
      return { g, lines, long: lines[0].getTotalLength(), ball };
    };
    ring = { at, halves: [half(floor, 1), half(back, -1)], name: null };
    if (named) nameRing();
    unroll();
  };
  const nameRing = () => {
    if (!ring) return;
    const name = plate(front, spots.name, 176, 'event loop');
    name.classList.add('in-loop');
    // Once more around.
    name.addEventListener('pointerdown', () => {
      if (ring?.at !== 1) return;
      ring.at = 0;
      void roll(1, 1.7);
    });
    ring.name = name;
    return name;
  };
  const ringPieces = () =>
    ring ? [...ring.halves.map(({ g }) => g), ring.name?.parentElement] : [];
  /** The thread is out up to where the ball is. */
  const unroll = () => {
    ring?.halves.forEach(({ lines, long, ball }, i) => {
      const out = clamp(ring!.at * 2 - i, 0, 1) * long;
      for (const line of lines) {
        line.setAttribute('stroke-dasharray', `${out.toFixed(1)} ${(long + 40).toFixed(1)}`);
        line.setAttribute('visibility', out > 1 ? 'visible' : 'hidden');
      }
      const p = lines[0].getPointAtLength(out);
      ball.setAttribute('visibility', ring!.at > 0.5 === i > 0 ? 'visible' : 'hidden');
      ball.setAttribute(
        'transform',
        `translate(${p.x.toFixed(1)} ${(p.y - 10).toFixed(1)}) rotate(${(-ring!.at * 1300).toFixed(0)})`,
      );
    });
  };
  const roll = async (to: number, seconds: number) => {
    if (!ring) return;
    const tween = go(ring, { at: to, ease: 'power1.inOut', onUpdate: unroll }, seconds);
    if (calm) unroll();
    await tween;
  };

  // ── Taking, stamping, putting away ──
  const take: IntroProps['take'] = async (card, rest, pace) => {
    stopCalling();
    const waitingCard = cards.get(card.id);
    cards.delete(card.id);
    const from = fromTray(
      Number(waitingCard ? gsap.getProperty(waitingCard, 'x') : SLOT.x),
      SLOT.y,
    );
    look(from);
    const corner = { x: from.x + 15 * tray.scale, y: from.y - 8 * tray.scale };
    await move(right, corner, 0.2 * pace);
    if (waitingCard) {
      gsap.killTweensOf(waitingCard);
      waitingCard.remove();
    }
    held.card = drawCard(right.grip, card);
    Object.assign(held, { x: from.x - corner.x, y: from.y - corner.y, scale: tray.scale, turn: 0 });
    layCards(rest);
    look(WORK);
    void go(held, { x: -24, y: -4, scale: 1.35, ease: 'power2.inOut' }, 0.26 * pace);
    await move(right, { x: WORK.x + 24, y: WORK.y + 4 }, 0.26 * pace);
    // He does it.
    hop(5);
    if (calm) await pause(0.26 * pace);
    else {
      await go(held, { turn: 7, ease: 'sine.inOut' }, 0.09 * pace);
      await go(held, { turn: -6, ease: 'sine.inOut' }, 0.1 * pace);
      await go(held, { turn: 0, ease: 'sine.inOut' }, 0.07 * pace);
    }
  };
  const stamp: IntroProps['stamp'] = async (pace) => {
    await move(left, { x: WORK.x - 4, y: WORK.y - 68 }, 0.16 * pace, 'power2.out');
    await move(left, { x: WORK.x - 4, y: WORK.y - 30 }, 0.07 * pace, 'power2.in');
    if (!held.card) return;
    const tick = svgEl(held.card, 'g', { class: 'in-tick', transform: 'translate(0 3)' });
    svgEl(tick, 'circle', { r: 13 });
    svgEl(tick, 'path', { d: CHECK });
    hop(6);
  };
  const putAway: IntroProps['putAway'] = async (pace) => {
    void move(left, { x: WORK.x - 26, y: WORK.y - 72 }, 0.1 * pace, 'power2.out').then(() =>
      lower(left, 0.22 * pace),
    );
    await pause(0.12 * pace);
    const card = held.card;
    if (card) {
      // It leaves his hand and lands on the pile, lying down.
      held.card = null;
      const start = { x: right.x + held.x, y: right.y + held.y };
      bench.appendChild(card);
      const top = { x: spots.pile.x, y: spots.pile.y - Math.min(done, PILE_MAX) * PILE_STEP };
      card.removeAttribute('transform');
      gsap.set(card, { ...start, scaleX: held.scale, scaleY: held.scale });
      const seconds = 0.3 * pace;
      if (!calm) {
        gsap.to(card, { y: top.y, duration: seconds, ease: 'back.in(1.7)' });
        gsap.to(card, { scaleY: 0.4, rotation: -30, duration: seconds, ease: 'power2.in' });
      }
      await go(card, { x: top.x, ease: 'none' }, seconds);
      card.remove();
    }
    flatCard(done++);
    while (pile.childElementCount > PILE_MAX + 1) pile.firstElementChild?.remove();
  };

  /** The mark stays on the glass for a while. */
  const markGlass = () => {
    const place = svgEl(front, 'g', {
      class: 'in-tick',
      transform: `translate(${GLASS.x} ${GLASS.y}) rotate(-14)`,
    });
    const mark = svgEl(place, 'g');
    svgEl(mark, 'circle', { r: 31 });
    svgEl(mark, 'path', { d: 'M-15 1L-4 12L16 -12' });
    const seen = gsap.timeline({ onComplete: () => place.remove() });
    if (!calm) seen.from(mark, { scale: 1.3, duration: 0.2, ease: 'power2.out' });
    seen.to(mark, { opacity: 0, duration: calm ? 0.001 : 0.5 }, 3);
  };
  /** Counts the times he calls, and the ones he has a card to see to: that one is over then. */
  let calls = 0;
  /** From far to near: when it hits the glass it is bigger. */
  const nearGlass = (scale: number, seconds: number) =>
    gsap.to(stampTool, { scale, duration: seconds, svgOrigin: '0 0', overwrite: true });
  const stampGlass: IntroProps['stampGlass'] = () => {
    if (!armed) return false;
    if (calm) {
      markGlass();
      return true;
    }
    const mine = ++calls;
    const { x, y } = GLASS;
    void (async () => {
      await move(left, { x: x - 8, y: y - 92 }, 0.26, 'back.out(1.5)');
      if (mine !== calls) return;
      nearGlass(1.7, 0.12);
      await move(left, { x, y: y - 46 }, 0.12, 'power2.in');
      if (mine !== calls) return;
      markGlass();
      nearGlass(1, 0.2);
      await move(left, { x: x - 8, y: y - 96 }, 0.22, 'power2.out');
      await pause(0.35);
      if (mine === calls) lower(left, 0.3);
    })();
    return true;
  };
  /** The stamp is for his job again. If the arm were still on its way, he would never get to stamp. */
  const stopCalling = () => {
    calls++;
    nearGlass(1, 0.1);
  };

  // ── The stamp of the end ──
  const paintSeal = () => {
    const place = svgEl(front, 'g', {
      class: 'in-seal',
      transform: `translate(${spots.seal.x} ${spots.seal.y}) rotate(-9) scale(${spots.seal.r / 104})`,
    });
    const g = svgEl(place, 'g');
    svgEl(g, 'circle', { class: 'in-seal-disc', r: 104 });
    svgEl(g, 'circle', { class: 'in-seal-ring', r: 60 });
    svgEl(g, 'path', { class: 'in-seal-check', d: 'M-30 2L-9 25L33 -24' });
    svgEl(g, 'path', { id: 'in-seal-arc', d: 'M-74 0A74 74 0 0 1 74 0', fill: 'none' });
    svgEl(g, 'path', { id: 'in-seal-arc-low', d: 'M-90 0A90 90 0 0 0 90 0', fill: 'none' });
    for (const [arc, words] of [
      ['in-seal-arc', 'YA CONOCÉS'],
      ['in-seal-arc-low', 'A MAIN'],
    ]) {
      const text = svgEl(g, 'text', { class: 'in-seal-text', 'text-anchor': 'middle' });
      svgEl(text, 'textPath', { href: `#${arc}`, startOffset: '50%' }).textContent = words;
    }
    return g;
  };

  const strip = () => {
    for (const piece of [yarn, sheet, ...ringPieces(), ...front.children]) if (piece) leave(piece);
    yarn = yarnBall = sheet = ring = null;
  };
  const showTray = (on: boolean) => {
    scene.tray.show(on);
    hands(on);
    if (on) return;
    for (const card of cards.values()) card.remove();
    cards.clear();
    more.textContent = '';
    held.card?.remove();
    held.card = null;
    pile.replaceChildren();
    done = 0;
  };

  const place = (next: View) => {
    view = next;
    spots = SPOTS[view];
    tray = SETS[view].tray;
    bench.setAttribute('transform', `scale(${1 / tray.scale}) translate(${-tray.x} ${-tray.y})`);
    pile.setAttribute('transform', `translate(${spots.pile.x} ${spots.pile.y})`);
    if (what === 'yarn') layYarn(false);
    if (sheet && !sheetTaken) gsap.set(sheet, { ...spots.sheet.home });
    if (ring) {
      const { at, name } = ring;
      for (const piece of ringPieces()) piece?.remove();
      layRing(at, !!name);
    }
    draw();
  };

  /** Nothing of this keeps moving. */
  const stopAll = () => {
    const pieces = [back, floor, waiting, bench, front, air].flatMap((g) =>
      Array.from(g.querySelectorAll('*')),
    );
    gsap.killTweensOf([right, left, held, ...(ring ? [ring] : []), ...pieces]);
  };
  const reset = () => {
    stopAll();
    shutDoor();
    for (const piece of [yarn, sheet, ...ringPieces(), ...front.children]) piece?.remove();
    yarn = yarnBall = sheet = ring = null;
    air.replaceChildren();
    flying = 0;
    showTray(false);
    look(null);
    what = null;
  };

  place('wide');
  gsap.ticker.add(draw);

  return {
    put(next) {
      if (next === what) return;
      const working = what === 'desk' || what === 'turn';
      what = next;
      if (next === 'yarn' || next === 'sheet') {
        strip();
        if (working) showTray(false);
        look(null);
        if (next === 'yarn') layYarn(true);
        else laySheet();
        return;
      }
      if (!working) {
        strip();
        look(null);
        showTray(true);
      }
      if (next === 'turn') layRing();
    },
    tug,
    onAnswer: (listener) => answers.push(listener),
    async read() {
      const paper = sheet;
      if (!paper) return;
      sheetTaken = true;
      paper.classList.add('is-taken');
      look(spots.sheet.read);
      await go(paper, { ...spots.sheet.read, opacity: 1, ease: 'back.out(1.4)' }, 0.45);
      const mark = paper.querySelector('.in-code-mark')!;
      const lines = Array.from(paper.querySelectorAll('.in-code-line'));
      mark.setAttribute('visibility', 'visible');
      for (const [i, line] of lines.entries()) {
        mark.setAttribute('y', String(-46 + i * 32));
        look({ x: spots.sheet.read.x, y: spots.sheet.read.y - 30 + i * 32 });
        hop(14);
        await pause(LINE_S);
        line.classList.add('is-read');
      }
      mark.setAttribute('visibility', 'hidden');
      const check = svgEl(svgEl(paper, 'g', { transform: 'translate(126 -77)' }), 'g', {
        class: 'in-tick',
      });
      svgEl(check, 'circle', { r: 17 });
      svgEl(check, 'path', { d: CHECK });
      popIn(check);
      look(null);
    },
    async fall(card, from) {
      if (calm || !from) return;
      const i = cards.size + flying;
      flying += 1;
      const sky = air.getBoundingClientRect();
      const scale = Math.abs(screen({ x: 100, y: 0 }).x - screen({ x: 0, y: 0 }).x) / 100;
      const at = fromTray(slotX(i), SLOT.y - DROP);
      const to = screen(at);
      const ghost = drawCard(air, card);
      const start = { x: from.x - sky.left, y: from.y - sky.top };
      const end = { x: to.x - sky.left, y: to.y - sky.top };
      gsap.set(ghost, { ...start, scale: scale * 0.5, opacity: 0.4 });
      void go(ghost, { scale: scale * tray.scale, opacity: 1, ease: 'back.out(2.2)' }, 0.24);
      gsap.to(ghost, {
        y: end.y,
        duration: 0.32,
        ease: end.y > start.y ? 'power1.in' : 'power2.out',
      });
      await go(ghost, { x: end.x, ease: 'sine.inOut' }, 0.32);
      ghost.remove();
      flying -= 1;
    },
    wait: layCards,
    take,
    stamp,
    stampGlass,
    putAway,
    rest() {
      lower(right, 0.25);
      look(null);
    },
    hands,
    async turn(part) {
      if (part === 'take') {
        const card: Card = { id: -1, kind: 'heart' };
        layCards([card]);
        look(fromTray(slotX(0), SLOT.y));
        await pause(0.9);
        const taking = take(card, [], 2.4);
        await pause(0.48);
        await Promise.all([taking, roll(0.25, 0.9)]);
        return;
      }
      if (part === 'back') {
        await stamp(2);
        void putAway(2.2);
        await roll(0.5, 0.9);
        look(fromTray(0, SLOT.y));
        lower(right, 0.4);
        await roll(1, 1.2);
        return;
      }
      const name = nameRing();
      if (name) popIn(name);
    },
    seal() {
      const g = paintSeal();
      if (calm) return;
      gsap.fromTo(
        g,
        { scale: 2.6, opacity: 0 },
        {
          scale: 1,
          opacity: 1,
          duration: 0.26,
          ease: 'power3.in',
          onComplete: () => {
            hop(46);
            gsap.fromTo(
              g,
              { scale: 0.94 },
              { scale: 1, duration: 0.4, ease: 'elastic.out(1,0.5)' },
            );
          },
        },
      );
    },
    peek: (knocked) => void peek(knocked),
    onScreen: (at) => screen(at),
    place,
    reset,
    destroy() {
      gsap.ticker.remove(draw);
      stopAll();
      shutDoor();
      air.replaceChildren();
    },
  };

  /** On the screen, like the events. */
  function screen(at: Point): Point {
    const box = host.getBoundingClientRect();
    const p = scene.toScreen(at.x, at.y);
    return { x: box.left + p.x, y: box.top + p.y };
  }
}
