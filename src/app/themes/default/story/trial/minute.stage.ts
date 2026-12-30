import gsap from 'gsap';
import { photoBox } from '../photo/photo.print';
import { createScene, Scene, SceneCue } from '../scene/scene';
import { MAIN_AT } from '../scene/scene.art';
import { svgEl } from '../scene/scene.svg';
import { frameFor } from '../story.home';
import { Card, Part, partOf, PHOTOS, TAPS, Touch } from './minute.desk';
import {
  At,
  DeskLayout,
  HANGS_AT,
  HUGE_SIZE,
  layoutFor,
  Rect,
  RoomLayout,
  roomFor,
  rowAt,
} from './minute.layout';
import type { MinuteScene } from './minute.play';

/**
 * Everything that moves in "Un minuto": the cards, the two hands of the player, the violet one,
 * and at the end the room of main. The cards are buttons that the template draws; here they only
 * go from one place to another.
 */
export interface MinuteParts {
  stage: HTMLElement;
  page: { rectOf(part: Part | null): DOMRect; pop(part: Part): void };
  /** What whoever visits the page moves. */
  cursor: HTMLElement;
  desk: SVGSVGElement;
  hands: SVGSVGElement;
  /** Where the cards are, and what flies over them. */
  cards: HTMLElement;
  air: HTMLElement;
  /** Where main goes at the end. */
  scene: HTMLElement;
  /** Resolves when what changed is already drawn. */
  drawn(): Promise<void>;
}

/** Against a unit of the drawing: a hand is about as big as a card. */
const HAND = 1.32;
/** From the wrist to the tip of the fingers. */
const REACH = 66;
/** A hand at rest leans on the card a bit. */
const LEAN = -13;
/** Out of the stage, to the right. */
const OUT = 170;
/** The ball of thread, from the wrist of the hand that holds it, and its lines. */
const BALL = { x: -8, y: -82, r: 27 };
const BALL_LINES = 'M-23 -9C-7 -20 13 -20 23 -7M-25 5C-5 -7 16 -5 25 7M-16 20C0 9 14 11 20 18';
const ALONG_THE_ARM =
  'M-24 -72C-82 -78 -68 -20 -58 20S-78 100 -62 150S-80 240 -62 300S-80 390 -62 450S-80 540 -62 600S-80 700 -62 760S-80 850 -62 910';
/** Main's, on the floor at his side: from his feet, in units of his room. */
const HIS_BALL = { x: 226, y: -12 };
/** The photo of the huge one, in parts of how wide the card is: from its middle, and how high it is. */
const PRINT = { top: -0.31, h: 0.48 };

const WHO = {
  main: { skin: 'var(--pp-peach-2)', arm: 'var(--pp-peach)' },
  worker: { skin: '#b9a3ea', arm: '#d9cbf4' },
};

export class MinuteStage implements MinuteScene {
  private parts!: MinuteParts;
  private calm = false;
  private at!: DeskLayout;
  private room!: RoomLayout;
  private size = { w: 0, h: 0 };
  private right!: SVGGElement;
  private left!: SVGGElement;
  private violet!: SVGGElement;
  private deskArt!: SVGGElement;
  private scene: Scene | null = null;
  /** The two threads are out, and his is here. */
  private threads: SVGGElement | null = null;
  /** The cards of the desk, in order. */
  private order: Card[] = [];
  /** When each one gets where it goes. */
  private readonly landing = new Map<number, Promise<void>>();
  private readonly timers = new Set<gsap.core.Tween>();
  /** The last hand that hit the huge one. */
  private leftNext = false;
  private cues: ((cue: SceneCue) => void) | null = null;

  mount(parts: MinuteParts, calm: boolean): void {
    this.parts = parts;
    this.calm = calm;
    const { hands, desk } = parts;
    this.deskArt = svgEl(desk, 'g');
    this.left = drawHand(hands, 'main');
    this.right = drawHand(hands, 'main');
    this.violet = drawHand(hands, 'worker');
    // Its thread goes along the arm, under everything.
    const { yarn, ball } = drawYarn(this.violet, 'worker', BALL, ALONG_THE_ARM);
    this.violet.prepend(yarn);
    ball.addEventListener('pointerdown', () => this.tug(ball, 'worker'));
    this.arrange();
  }

  onCue(listener: (cue: SceneCue) => void): void {
    this.cues = listener;
  }

  destroy(): void {
    this.clear();
    this.scene?.destroy();
    this.scene = null;
  }

  reset(): void {
    this.clear();
    this.scene?.destroy();
    this.scene = this.threads = null;
    this.parts.stage.classList.remove('has-threads');
    this.parts.scene.replaceChildren();
    this.arrange();
  }

  private clear(): void {
    for (const timer of this.timers) timer.kill();
    this.timers.clear();
    this.landing.clear();
    this.order = [];
    const { parts } = this;
    gsap.killTweensOf([
      this.left,
      this.right,
      this.violet,
      parts.cursor,
      ...parts.cards.children,
      ...parts.air.children,
    ]);
    parts.air.replaceChildren();
    gsap.set(parts.cursor, { x: 0, y: 0, autoAlpha: 0, scale: 1 });
  }

  // ── Where everything goes ──
  arrange(): void {
    const { stage } = this.parts;
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    this.size = { w, h };
    this.at = layoutFor(w, h);
    this.room = roomFor(w, h);
    const { at, room } = this;
    const px = (n: number) => `${n.toFixed(2)}px`;
    const rect = (name: string, { x, y, w: rw, h: rh }: Rect) => ({
      [`--${name}-x`]: px(x),
      [`--${name}-y`]: px(y),
      [`--${name}-w`]: px(rw),
      [`--${name}-h`]: px(rh),
    });
    const vars = {
      '--k': px(at.k),
      '--around': px(at.around),
      '--card': px(at.size),
      '--huge': px(at.size * HUGE_SIZE),
      '--card-y': px(at.card.y),
      // What a unit of the room of main measures: he is as wide as 256 of them.
      '--s': px(room.spot.k),
      ...rect('page', at.page),
      ...rect('note', at.note),
      ...rect('room-page', room.page),
      ...rect('talk', room.talk),
      ...rect('box', room.box),
    };
    for (const [name, value] of Object.entries(vars)) stage.style.setProperty(name, value);
    stage.dataset['shape'] = at.shape;
    stage.dataset['side'] = room.side;
    this.drawDesk();
    this.rest(0);
    if (this.scene) gsap.set([this.left, this.right], { y: h + 130 * at.k });
    gsap.set(this.violet, { x: w + OUT * at.k, y: at.card.y, rotation: -90, scale: HAND * at.k });
    for (const card of this.order) this.toPlace(card, 0);
    this.scene?.frame(frameFor(w, h, room.spot));
    if (!this.threads) return;
    this.placeThreads();
    this.sway();
  }

  private drawDesk(): void {
    const { w, h } = this.size;
    const { at, deskArt } = this;
    const { k, edge, row, step, rowSize } = at;
    deskArt.replaceChildren();
    if (edge) {
      svgEl(deskArt, 'rect', { class: 'min-wood', x: -20, y: edge, width: w + 40, height: h + 60 });
      svgEl(deskArt, 'path', { class: 'min-edge', d: `M-20 ${edge}H${w + 40}` });
    } else {
      svgEl(deskArt, 'rect', { class: 'min-wood', x: -20, y: -20, width: w + 40, height: h + 60 });
    }
    // The grain of the wood: a few long lines, always in the same place.
    const deep = h - edge;
    for (const [from, long, down] of GRAIN) {
      const x = from * w;
      const y = edge + down * deep;
      const d = `M${x} ${y}q${long * w * 0.5} ${5 * k} ${long * w} 0`;
      svgEl(deskArt, 'path', { class: 'min-grain', d, 'stroke-width': 2.4 * k });
    }
    const pad = 9 * k;
    svgEl(deskArt, 'rect', {
      class: 'min-tray',
      x: row.x - rowSize / 2 - pad,
      y: row.y - rowSize / 2 - pad,
      width: step * 4 + rowSize + pad * 2,
      height: rowSize + pad * 2,
      rx: 12 * k,
      'stroke-width': 2.2 * k,
    });
  }

  /** The place of a card, and how big it is there. */
  private placeOf(card: Card): At & { scale: number } {
    const { at } = this;
    const n = this.order.indexOf(card);
    if (n < 1) return { ...at.card, scale: 1 };
    const full = card.kind === 'huge' ? at.size * HUGE_SIZE : at.size;
    return { ...rowAt(at, n - 1), scale: at.rowSize / full };
  }

  private elementOf(card: Card): HTMLElement | null {
    return this.parts.cards.querySelector<HTMLElement>(`[data-id="${card.id}"]`);
  }

  private toPlace(card: Card, seconds = 0.26): void {
    const el = this.elementOf(card);
    if (!el) return;
    const { x, y, scale } = this.placeOf(card);
    gsap.to(el, {
      x,
      y,
      scale,
      rotation: 0,
      duration: this.takes(seconds),
      ease: 'power2.out',
      overwrite: true,
    });
  }

  /** The one that was behind is now in front: everyone moves one place. */
  private moveUp(): void {
    for (const card of this.order) this.toPlace(card);
    const [first] = this.order;
    if (first) this.landing.set(first.id, this.pass(0.26));
    if (first?.kind === 'huge') {
      this.after(0.2, () => this.thud());
    } else {
      this.rest();
    }
  }

  // ── Whoever visits the page ──
  async visit(touch: Touch | { kind: 'huge' }): Promise<void> {
    const { parts } = this;
    const { cursor } = parts;
    const part = partOf(touch);
    const { x, y } = this.inStage(parts.page.rectOf(part));
    const el = cursor;
    const far = Math.hypot(
      x - Number(gsap.getProperty(el, 'x')),
      y - Number(gsap.getProperty(el, 'y')),
    );
    const first = !Number(gsap.getProperty(el, 'opacity'));
    if (first) gsap.set(el, { x: x + 90 * this.at.k, y: y + 70 * this.at.k });
    const seconds = far < 6 ? 0.12 : 0.34;
    gsap.to(el, { x, y, autoAlpha: 1, duration: this.takes(seconds), ease: 'power2.inOut' });
    await this.pass(seconds);
    gsap.fromTo(el, { scale: 0.76 }, { scale: 1, duration: this.takes(0.22), ease: 'back.out(3)' });
  }

  // ── The cards ──
  drop(card: Card, from?: At): void {
    this.order.push(card);
    const start = from ?? this.inStage(this.parts.page.rectOf(partOf(card)));
    this.landing.set(card.id, this.fall(card, start));
  }

  held(card: Card): Promise<void> {
    return this.landing.get(card.id) ?? Promise.resolve();
  }

  private async fall(card: Card, from: At): Promise<void> {
    await this.parts.drawn();
    const el = this.elementOf(card);
    if (!el) return;
    const huge = card.kind === 'huge';
    const inHands = this.order[0] === card;
    const seconds = huge && inHands ? 0.58 : 0.42;
    gsap.set(el, { xPercent: -50, yPercent: -50, x: from.x, y: from.y, scale: 0.16, autoAlpha: 1 });
    const { x, y, scale } = this.placeOf(card);
    const duration = this.takes(seconds);
    gsap.to(el, { x, scale, rotation: 0, duration, ease: 'power1.in' });
    gsap.to(el, { y, duration, ease: huge ? 'power3.in' : 'power2.in' });
    await this.pass(seconds);
    if (!this.order.includes(card)) return;
    if (huge && this.order[0] === card) {
      this.thud();
      await this.pass(0.35);
    } else {
      this.cues?.({ kind: 'catch' });
      this.squash(el, 0.9);
    }
  }

  /** The huge one lands: everything on the desk jumps. */
  private thud(): void {
    const [huge] = this.order;
    const el = huge && this.elementOf(huge);
    if (!el) return;
    this.cues?.({ kind: 'hit', force: 1 });
    this.rest(0.12);
    this.squash(el, 0.82);
    // On a phone there is the note over the card, or the edge of the table: it jumps out of the photo.
    this.pop('¡PUM!', { x: 0, y: this.at.shape === 'wide' ? -108 : 14 }, 'min-pum');
    if (this.calm) return;
    const { k } = this.at;
    const jump = [`0 ${7 * k}px`, `0 ${-3 * k}px`, '0 0'].map((translate) => ({ translate }));
    this.parts.stage.animate(jump, { duration: 260, easing: 'ease-out' });
    for (const other of this.order.slice(1)) {
      this.elementOf(other)?.animate(
        [{ translate: '0 0' }, { translate: `0 ${-16 * k}px` }, { translate: '0 0' }],
        { duration: 340, easing: 'ease-out' },
      );
    }
  }

  pat(card: Card, n: number): void {
    const el = this.elementOf(card);
    if (!el) return;
    const { k } = this.at;
    this.leftNext = !this.leftNext;
    const side = this.leftNext ? -1 : 1;
    const wide = (this.at.size * HUGE_SIZE) / k;
    const at = { x: side * 46, y: wide * (PRINT.top + (PRINT.h * (n - 0.5)) / TAPS) };
    this.slap(this.leftNext ? this.left : this.right, at);
    this.squash(el, 0.94);
    this.cues?.({ kind: 'hit', force: 0.24 });
    this.dust(at, side);
    if (!this.calm) {
      gsap.fromTo(el, { rotation: side * 1.6 }, { rotation: 0, duration: 0.2, ease: 'power2.out' });
      gsap.fromTo(el, { y: this.at.card.y + 5 * k }, { y: this.at.card.y, duration: 0.16 });
    }
  }

  async send(card: Card): Promise<void> {
    const el = this.elementOf(card);
    const [x, y, scale] = ['x', 'y', 'scale'].map((prop) => Number(gsap.getProperty(el, prop)));
    this.order = this.order.filter((c) => c !== card);
    this.landing.delete(card.id);
    this.moveUp();
    if (!el) return;
    const ghost = el.cloneNode(true) as HTMLElement;
    ghost.removeAttribute('data-id');
    ghost.classList.add('is-done');
    ghost.inert = true;
    this.parts.air.append(ghost);
    gsap.set(ghost, { xPercent: -50, yPercent: -50, x, y, scale, rotation: 0 });
    if (card.kind !== 'huge') this.slap(this.right, { x: 16, y: 4 });
    this.cues?.({ kind: 'hit', force: 0.18 });
    const part = partOf(card);
    const to = this.inStage(this.parts.page.rectOf(part));
    const duration = this.takes(0.34);
    const delay = this.takes(0.09);
    gsap.to(ghost, { x: to.x, scale: 0.2, rotation: -9, duration, delay, ease: 'power1.in' });
    gsap.to(ghost, { y: to.y, duration, delay, ease: 'power2.out' });
    await this.pass(0.43);
    gsap.killTweensOf(ghost);
    ghost.remove();
    this.cues?.({ kind: 'twinkle' });
    if (part) void this.parts.drawn().then(() => this.parts.page.pop(part));
  }

  refuse(card: Card): void {
    this.cues?.({ kind: 'knock' });
    const { k } = this.at;
    const shake = [-6, 6, -4, 3, 0].map((x) => ({ translate: `${x * k}px 0` }));
    this.elementOf(card)?.animate(shake, 260);
    const [first] = this.order;
    const hop = [0, -12, 0].map((y) => ({ translate: `0 ${y * k}px` }));
    if (first) this.elementOf(first)?.animate(hop, { duration: 260, delay: 160 });
  }

  // ── The violet hand ──
  async takeAway(card: Card): Promise<void> {
    const { violet, at, size } = this;
    const { k } = at;
    const out = size.w + OUT * k;
    const el = this.elementOf(card);
    gsap.set(violet, { x: out, y: at.card.y - 6 * k, rotation: -90 });
    gsap.to(violet, {
      x: at.card.x + 158 * k,
      duration: this.takes(0.55),
      ease: 'power3.out',
    });
    await this.pass(0.55);
    await this.look(0.6);
    // Mine let go.
    this.hold(this.right, { x: 150, y: 150 }, LEAN, 0.22);
    this.hold(this.left, { x: -150, y: 150 }, -LEAN, 0.22);
    this.cues?.({ kind: 'catch' });
    gsap.to(violet, { x: `-=${16 * k}`, duration: this.takes(0.12) });
    await this.pass(0.16);
    this.cues?.({ kind: 'lift' });
    const duration = this.takes(0.7);
    const far = size.w - at.card.x + at.size * 1.4 + OUT * k;
    gsap.to(violet, { x: `+=${far}`, duration, ease: 'power2.in' });
    if (el) gsap.to(el, { x: `+=${far}`, rotation: 5, duration, ease: 'power2.in' });
    await this.pass(0.7);
    this.order = this.order.filter((c) => c !== card);
    this.landing.delete(card.id);
    this.moveUp();
  }

  async bring(card: Card): Promise<void> {
    this.order.push(card);
    await this.parts.drawn();
    const el = this.elementOf(card);
    if (!el) return;
    const { violet, at, size } = this;
    const { k } = at;
    const out = size.w + OUT * k;
    const { x, y, scale } = this.placeOf(card);
    const grip = (at.size * scale) / 2 + REACH * 0.78 * HAND * k;
    gsap.set(el, { xPercent: -50, yPercent: -50, x: out - grip, y, scale, autoAlpha: 1 });
    gsap.set(violet, { x: out, y, rotation: -90 });
    const duration = this.takes(0.75);
    gsap.to(el, { x, duration, ease: 'power2.out' });
    gsap.to(violet, { x: x + grip, duration, ease: 'power2.out' });
    await this.pass(0.75);
    await this.look(this.calm ? 0.9 : 0.1);
    this.cues?.({ kind: 'deliver' });
    gsap.to(violet, { x: out, duration: this.takes(0.5), ease: 'power2.in' });
    if (this.order.includes(card)) this.squash(el, 0.88);
  }

  // ── Main ──
  async reveal(): Promise<void> {
    const { parts, size, room, at } = this;
    await parts.drawn();
    const down = size.h + 130 * at.k;
    const duration = this.takes(0.5);
    gsap.to([this.left, this.right], { y: down, duration, ease: 'power2.in' });
    gsap.to(parts.cursor, { autoAlpha: 0, duration: 0.2 });
    this.order = [];
    const scene = createScene(parts.scene, this.calm);
    this.scene = scene;
    scene.onCue((cue) => this.cues?.(cue));
    scene.frame(frameFor(size.w, size.h, room.spot));
    scene.hang(photoBox(PHOTOS.at(-1)!), { y: HANGS_AT });
    // The room comes up with CSS: the scene stops GSAP's clock for as long as it is out of sight.
    await this.pass(1.15);
  }

  attend(from: At): void {
    const svg = this.parts.scene.querySelector('svg');
    const matrix = svg?.getScreenCTM();
    if (!this.scene || !matrix) return;
    const { left, top } = this.parts.stage.getBoundingClientRect();
    const attend: (from: DOMPoint) => void = this.scene.attend;
    attend(new DOMPoint(from.x + left, from.y + top).matrixTransform(matrix.inverse()));
  }

  async onMain(): Promise<void> {
    await this.scene?.dropOnMain();
  }

  async offMain(): Promise<void> {
    void this.parts.drawn().then(() => this.parts.page.pop('photo'));
    await this.scene?.thaw();
  }

  /** The violet hand comes back, with its ball of thread. His was there all along: now it is seen. */
  showThreads(): void {
    const main = this.parts.scene.querySelector('.jh-main-pose');
    if (!main) return;
    const { x, y } = HIS_BALL;
    const { yarn, ball } = drawYarn(
      main.parentNode as SVGElement,
      'main',
      { ...HIS_BALL, r: BALL.r },
      `M97 -60C147 -42 ${x - 70} ${y + 14} ${x - 20} ${y + 8}`,
    );
    yarn.setAttribute('transform', `translate(${MAIN_AT.x} ${MAIN_AT.y})`);
    main.before(yarn);
    ball.addEventListener('pointerdown', (event) => {
      event.stopPropagation(); // the floor under it would answer too
      this.tug(ball, 'main');
    });
    this.threads = yarn;
    this.parts.stage.classList.add('has-threads');
    this.placeThreads();
    this.cues?.({ kind: 'catch' });
    if (this.calm) return;
    // Not `from`: with it GSAP reads the hand again, and its `svgOrigin` moves each time.
    const { x: to } = this.yarnAt();
    const onComplete = () => this.sway();
    gsap.fromTo(
      this.violet,
      { x: this.size.w + OUT * this.at.k },
      { x: to, duration: 0.7, ease: 'back.out(1.2)', onComplete },
    );
    gsap.from(this.threads, { opacity: 0, duration: 0.4 });
  }

  private placeThreads(): void {
    const { violet, room } = this;
    gsap.killTweensOf(violet);
    gsap.set(violet, { ...this.yarnAt(), rotation: -90 });
    this.threads?.setAttribute('visibility', room.his ? 'visible' : 'hidden');
  }

  /** The violet wrist, with its ball in place. It comes lying down: up in the drawing is to the left. */
  private yarnAt(): At {
    const { yarn } = this.room;
    const scale = HAND * this.at.k;
    return { x: yarn.x - BALL.y * scale, y: yarn.y + BALL.x * scale };
  }

  /** It is alive: it doesn't hold still. */
  private sway(): void {
    if (this.calm) return;
    const y = 5 * this.at.k;
    gsap.to(this.violet, {
      y: `+=${y}`,
      duration: 1.5,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
    });
  }

  /** One of the balls of thread was touched. */
  private tug(ball: Element, who: 'main' | 'worker'): void {
    this.cues?.({ kind: 'poke', who, angry: false });
    if (this.calm) return;
    const jump = [0, -16, 0, -5, 0].map((y, i) => ({
      transform: `translateY(${y}px) rotate(${i * 65}deg)`,
    }));
    ball.animate(jump, { duration: 700, easing: 'ease-out' });
  }

  // ── The hands ──
  /** Nobody does anything: the right hand shows what to do. */
  beckon(): void {
    const [first] = this.order;
    if (!first || this.calm || this.scene) return;
    this.slap(this.right, first.kind === 'huge' ? { x: 46, y: -30 } : { x: 16, y: -14 }, 0.3);
  }

  /** At the sides of the card, or holding the huge one. */
  private rest(seconds = 0.24): void {
    if (this.scene) return; // they are gone: these were the hands of main
    const huge = this.order[0]?.kind === 'huge';
    const { at } = this;
    const x = (at.hand.x - at.card.x) / at.k + (huge ? 32 : 0);
    const y = (at.hand.y - at.card.y) / at.k + (huge ? 26 : 0);
    this.hold(this.right, { x, y }, LEAN, seconds);
    this.hold(this.left, { x: -x, y }, -LEAN, seconds);
  }

  /** The wrist goes there, in units from the middle of the card. */
  private hold(hand: SVGGElement, { x, y }: At, rotation: number, seconds: number): void {
    const { k, card } = this.at;
    const scale = HAND * k;
    gsap.to(hand, {
      x: card.x + x * k,
      y: card.y + y * k,
      rotation,
      scaleX: hand === this.left ? -scale : scale,
      scaleY: scale,
      duration: this.takes(seconds),
      ease: 'power2.out',
      overwrite: true,
    });
  }

  /** The tips of the fingers hit there, and the hand goes back. */
  private slap(hand: SVGGElement, { x, y }: At, seconds = 0.07): void {
    if (this.calm) return;
    this.hold(hand, { x, y: y + REACH * HAND }, 0, seconds);
    this.after(seconds + 0.02, () => this.rest());
  }

  // ── Small things ──
  private squash(el: Element, to: number): void {
    if (this.calm) return;
    el.animate([{ scale: `${2 - to} ${to}` }, { scale: '1 1' }], {
      duration: 220,
      easing: 'cubic-bezier(0.3, 1.6, 0.6, 1)',
    });
  }

  /** What was stuck to the photo flies off that spot, in units from the middle of the card. */
  private dust({ x, y }: At, side: number): void {
    if (this.calm) return;
    const { card, k } = this.at;
    for (const [out, up] of FLAKES) {
      const el = document.createElement('i');
      el.className = 'min-flake';
      this.parts.air.append(el);
      const turn = side * out;
      gsap.set(el, { x: card.x + (x + turn * 0.3) * k, y: card.y + y * k, rotation: turn });
      gsap.to(el, { x: `+=${turn * k}`, rotation: turn * 4, duration: 0.6, ease: 'power1.out' });
      gsap.to(el, { y: `-=${up * k}`, duration: 0.22, ease: 'power2.out' });
      gsap.to(el, { y: `+=${70 * k}`, duration: 0.38, delay: 0.22, ease: 'power2.in' });
      gsap.to(el, { autoAlpha: 0, duration: 0.16, delay: 0.44 });
      this.after(0.62, () => el.remove());
    }
  }

  /** Something jumps out of the card, in units from its middle. */
  private pop(text: string, { x, y }: At, kind: string): void {
    const { card, k } = this.at;
    const el = document.createElement('span');
    el.className = kind;
    el.textContent = text;
    this.parts.air.append(el);
    const up = this.calm ? 40 : 0; // it doesn't go up by itself
    gsap.set(el, { xPercent: -50, yPercent: -50, x: card.x + x * k, y: card.y + (y - up) * k });
    gsap.fromTo(el, { scale: 0.5 }, { scale: 1, duration: this.takes(0.16), ease: 'back.out(3)' });
    if (!this.calm) gsap.to(el, { y: `-=${46 * k}`, duration: 0.85, ease: 'power2.out' });
    gsap.to(el, { autoAlpha: 0, duration: 0.25, delay: 0.6 });
    this.after(0.88, () => el.remove(), true);
  }

  private inStage({ x, y, width, height }: DOMRect): At {
    const { left, top } = this.parts.stage.getBoundingClientRect();
    return { x: x + width / 2 - left, y: y + height / 2 - top };
  }

  /** With reduced motion things are in their new place at once. */
  private takes(seconds: number): number {
    return this.calm ? 0 : seconds;
  }

  private pass(seconds: number): Promise<void> {
    return new Promise((done) => this.after(seconds, done));
  }

  /** Still, so that it is seen: with reduced motion it takes the same. */
  private look(seconds: number): Promise<void> {
    return new Promise((done) => this.after(seconds, done, true));
  }

  /** What goes away takes its time even without motion. */
  private after(seconds: number, act: () => void, always = false): void {
    const timer = gsap.delayedCall(always ? seconds : this.takes(seconds), () => {
      this.timers.delete(timer);
      act();
    });
    this.timers.add(timer);
  }
}

/** How far out and how high each flake of the old photo flies. */
const FLAKES: readonly (readonly [number, number])[] = [
  [18, 46],
  [58, 30],
  [94, 12],
  [-30, 34],
];

/** A ball of thread, with its thread along `d`. */
function drawYarn(
  parent: SVGElement,
  who: 'main' | 'worker',
  { x, y, r }: At & { r: number },
  d: string,
): { yarn: SVGGElement; ball: SVGGElement } {
  const yarn = svgEl(parent, 'g', { class: `min-yarn min-yarn--${who}` });
  svgEl(yarn, 'path', { class: 'min-thread-ink', d });
  svgEl(yarn, 'path', { class: 'min-thread', d });
  const ball = svgEl(svgEl(yarn, 'g', { transform: `translate(${x} ${y})` }), 'g', {
    class: 'min-ball',
  });
  svgEl(ball, 'circle', { r });
  svgEl(ball, 'path', { d: BALL_LINES });
  return { yarn, ball };
}

/** Where each line of the wood starts, how long it is and how far down: in parts of the desk. */
const GRAIN: readonly (readonly [number, number, number])[] = [
  [0.04, 0.12, 0.16],
  [0.2, 0.09, 0.66],
  [0.02, 0.1, 0.78],
  [0.36, 0.07, 0.9],
  [0.6, 0.08, 0.84],
  [0.71, 0.12, 0.62],
  [0.88, 0.09, 0.2],
  [0.9, 0.08, 0.88],
];

/** The middle of each finger, how high it gets and how long it is. */
const FINGERS: readonly (readonly [number, number, number])[] = [
  [-24, -58, 36],
  [-7.5, -66, 44],
  [9.5, -64, 42],
  [26, -53, 32],
];

/**
 * A right hand seen from above, with its arm: the origin is the wrist and the fingers go up. The
 * border is drawn first, all of it, so that no line shows between one piece and the next.
 */
function drawHand(parent: SVGElement, who: keyof typeof WHO): SVGGElement {
  const { skin, arm } = WHO[who];
  const g = svgEl(parent, 'g', { class: `min-hand min-hand--${who}` });
  const pieces = (cls: string, color: string, arms: string) => {
    const part = svgEl(g, 'g', { class: cls });
    svgEl(part, 'path', { class: 'min-arm', d: 'M0 -6C2 40 8 120 14 900', stroke: arms });
    const rect = (x: number, y: number, width: number, height: number, turn = '') =>
      svgEl(part, 'rect', {
        x,
        y,
        width,
        height,
        rx: Math.min(width, height) / 2,
        fill: color,
        ...(turn && { transform: turn }),
      });
    svgEl(part, 'rect', { x: -33, y: -40, width: 68, height: 52, rx: 20, fill: color });
    rect(-60, -26, 46, 19, 'rotate(32 -30 -16)');
    for (const [x, tip, long] of FINGERS) rect(x - 8.5, tip, 17, long);
  };
  pieces('min-hand-ink', 'var(--ink)', 'var(--ink)');
  pieces('min-hand-skin', skin, arm);
  svgEl(g, 'path', { class: 'min-knuckles', d: 'M-15.500 -40V-28M1 -44V-30M18 -40V-28' });
  gsap.set(g, { svgOrigin: '0 0' }); // it turns around the wrist
  return g;
}
