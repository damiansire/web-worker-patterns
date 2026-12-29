import gsap from 'gsap';
import type { View } from '../level/level.layout';
import { Call, createScene, Scene, SceneCue } from '../scene/scene';
import { svgEl } from '../scene/scene.svg';
import { boxOf, drawJob, mouthSvg, paintJob, pipeSvg, sizeOf } from './six.art';
import { Job, Place, Slot, TRAITS } from './six.deal';
import { HANDS, Layout, layoutFor, OVER_MAIN, placeAt, roomsOf, Spot } from './six.layout';
import type { SixScene } from './six.play';

/**
 * Everything that moves in "Seis cajas": the two rooms (a scene each), the box that the player
 * grabs, its rope, and what flies from one side to the other. The rooms are used from outside:
 * what they don't have (the wall, the tube, the box in the hand) is drawn over them, in the same
 * units.
 */
export interface StageParts {
  /** Holds `--x0`, `--y0` and `--u`: where a unit of the drawing falls, and what it measures. */
  body: HTMLElement;
  stage: HTMLElement;
  mainRoom: HTMLElement;
  workerRoom: HTMLElement;
  /** The box that is grabbed. */
  box: HTMLElement;
  tools: Readonly<Record<'scissors' | 'trash', HTMLElement>>;
  back: SVGSVGElement;
  front: SVGSVGElement;
  page: { rect(): DOMRect; rectOf(slot: Slot): DOMRect };
}

/** Where the letters go through the wall: the worker of the scene sends them this low. */
const SLOT_Y = 452;
const PIECES = 8;
/** The box is grabbed after moving this much, in px: less is a tap. */
const DRAG_PX = 7;
const CONFETTI = ['#f3c24f', '#fcdcbd', '#c9b8ec', '#cfe3b2', '#d6e5f6', '#e5534b'];
/** How many bits fall when every box is in its place, and in how many turns they do. */
const BITS = 46;
const TURNS = 12;
/** The little flags: the ones of the photo with the cake. */
const FLAGS = ['#e5534b', '#f3c24f', '#6b9fd0', '#86c27a'];
/** How long each piece of their string is, how far down it hangs and how many it has. */
const STRING = { long: 262, sag: 40, flags: 6 };

interface Pos {
  x: number;
  /** Its foot. */
  y: number;
  r: number;
  s: number;
  o: number;
}

export class SixStage implements SixScene {
  private parts!: StageParts;
  private main!: Scene;
  /** The worker's room, once it is open. */
  private other: Scene | null = null;
  private calm = false;
  private at!: Layout;
  /** What the last arrangement was for. */
  private arranged = '';
  private readonly pos: Pos = { x: 0, y: 0, r: 0, s: 1, o: 0 };
  /** The job of the box of the player: it is in use until somebody has it. */
  private job: Job | null = null;
  private size = { w: 148, h: 112 };
  /** The rope holds it. */
  private hangs = false;
  /** The ones that touch the page hang from its cable, and it doesn't let go wherever they go. */
  private cabled = false;
  /** The scene has it now: the cable goes where the scene draws it. */
  private lent: Element | null = null;
  private rope!: SVGPathElement;
  private cable!: SVGGElement;
  private drag: {
    id: number;
    dx: number;
    dy: number;
    x: number;
    y: number;
    moved: boolean;
  } | null = null;
  /** The worker sent a letter, and somebody waits for it at the wall. How high it comes. */
  private atWall: ((y: number) => void) | null = null;
  private readonly piles = new Map<number, SVGGElement[]>();
  /** The strings of little flags, one in each room. */
  private strings: SVGGElement[] = [];
  /** What is still to come in the party. */
  private party: gsap.core.Timeline | null = null;
  private lookedAt = 0;
  private cues: ((cue: SceneCue) => void) | null = null;

  mount(parts: StageParts, calm: boolean, view: View): void {
    this.parts = parts;
    this.calm = calm;
    this.main = createScene(parts.mainRoom, calm, { juggles: false, talksAbove: true });
    this.main.onCue((cue) => this.cues?.(cue));
    this.arrange(view);
    gsap.ticker.add(this.tick);
  }

  /**
   * The worker's room, once main's is on the screen: the two in one go held the page while it changed.
   * Whoever needs him sooner opens it.
   */
  openOther(): Scene {
    if (this.other) return this.other;
    const other = createScene(this.parts.workerRoom, this.calm, { juggles: false, workerIn: true });
    other.onCue((cue) => this.cues?.(cue));
    const { clientWidth: w, clientHeight: h } = this.parts.stage;
    if (this.at) other.frame(roomsOf(this.at, w, h).other);
    this.other = other;
    return other;
  }

  private get worker(): Scene {
    return this.openOther();
  }

  destroy(): void {
    gsap.ticker.remove(this.tick);
    gsap.killTweensOf([this.pos, ...this.strings]);
    this.party?.kill();
    for (const svg of [this.parts?.back, this.parts?.front]) {
      if (svg) gsap.killTweensOf(Array.from(svg.querySelectorAll('*')));
    }
    this.main?.destroy();
    this.other?.destroy();
  }

  onCue(listener: (cue: SceneCue) => void): void {
    this.cues = listener;
  }

  /** The page was touched, there: main sees to it. */
  attend(at: { clientX: number; clientY: number }): void {
    const attend: (from: Spot) => void = this.main.attend;
    attend(this.toUnits(at));
  }

  poke(who: 'main' | 'worker', at: number): void {
    (who === 'main' ? this.main : this.worker).touch(who, at);
  }

  /** Main looks at what he is talking about. */
  lookAt(el: Element | null): void {
    if (!el) return this.main.look(null);
    const { left, top, width, height } = el.getBoundingClientRect();
    this.main.look(this.toUnits({ clientX: left + width / 2, clientY: top + height / 2 }));
  }

  // ── Where everything goes ──
  arrange(view: View): void {
    const { body, stage, mainRoom, workerRoom, back, front } = this.parts;
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    // Whoever watches its size starts by telling the one it already had.
    const arranged = [view, w, h, stage.offsetTop].join();
    if (arranged === this.arranged) return;
    this.arranged = arranged;
    const at = layoutFor(view, w, h);
    this.at = at;
    const rooms = roomsOf(at, w, h);
    const px = (n: number) => `${n.toFixed(2)}px`;
    body.style.setProperty('--x0', px(at.x0));
    body.style.setProperty('--y0', px(at.y0));
    body.style.setProperty('--u', `${at.k.toFixed(4)}px`);
    body.style.setProperty('--wall-at', px(rooms.wallAt));
    body.style.setProperty('--other-at', px(rooms.otherAt));
    body.style.setProperty('--above', px(stage.offsetTop));
    body.style.setProperty('--stage-h', px(h));
    body.parentElement?.classList.toggle('is-small', at.small);
    body.parentElement?.classList.toggle('is-flat', at.flat);
    this.main.frame(rooms.main);
    this.other?.frame(rooms.other);
    const box = [-at.x0 / at.k, -at.y0 / at.k, w / at.k, h / at.k];
    for (const svg of [back, front])
      svg.setAttribute('viewBox', box.map((n) => n.toFixed(2)).join(' '));
    if (mainRoom && workerRoom) this.build();
    if (this.job && this.hangs) Object.assign(this.pos, { x: at.hang.x, y: at.hang.y });
    if (this.strings.length) this.hangFlags();
    this.put();
  }

  /** The wall, the tube and the hatch in the ceiling of the other room. */
  private build(): void {
    const { back } = this.parts;
    const { wall, thick, worker, tube, view, top, content } = this.at;
    const floor = content.y + content.h + 400;
    back.replaceChildren();
    const g = svgEl(back, 'g');
    svgEl(g, 'rect', { class: 'six-wall', x: wall, y: top, width: thick, height: floor - top });
    for (let y = top + 20; y < floor; y += 34) {
      svgEl(g, 'path', { class: 'six-brick', d: `M${wall} ${y}h${thick}` });
    }
    svgEl(g, 'rect', {
      class: 'six-slot',
      x: wall + thick / 2 - 4,
      y: SLOT_Y - 24,
      width: 8,
      height: 48,
      rx: 4,
    });
    // The hatch in the ceiling of the other room, where the tube ends.
    const half = view === 'wide' ? 104 : 86;
    const y = top + (view === 'wide' ? 44 : 30);
    svgEl(g, 'path', {
      class: 'six-tube',
      d: `M${worker - half + 12} ${top}V${y - 16}H${worker - half}V${y}H${worker + half}V${y - 16}H${worker + half - 12}V${top}Z`,
    });
    const mouth = svgEl(g, 'g', { transform: `translate(${tube.x} ${tube.y})` });
    svgEl(mouth, 'g').innerHTML = pipeSvg(wall - tube.x, top - tube.y);
    svgEl(mouth, 'g', { class: 'six-mouth-at' }).innerHTML = mouthSvg(wall - tube.x);
    this.rope = svgEl(back, 'path', { class: 'six-rope' });
    this.cable = svgEl(back, 'g', { class: 'six-cable' });
    svgEl(this.cable, 'path', { class: 'six-cable-ink' });
    svgEl(this.cable, 'path', { class: 'six-cable-in' });
    svgEl(this.cable, 'circle', { class: 'six-plug', r: 9 });
  }

  /** From the screen to units of the drawing. */
  private toUnits({ clientX, clientY }: { clientX: number; clientY: number }): Spot {
    const { left, top } = this.parts.stage.getBoundingClientRect();
    const { k, x0, y0 } = this.at;
    return { x: (clientX - left - x0) / k, y: (clientY - top - y0) / k };
  }

  /** The middle of a hole of the page, in units. */
  private holeOf(slot: Slot): Spot {
    const { left, top, width, height } = this.parts.page.rectOf(slot);
    return this.toUnits({ clientX: left + width / 2, clientY: top + height / 2 });
  }

  // ── Every frame ──
  private readonly tick = (): void => {
    if (!this.at) return;
    const { pos, drag } = this;
    const now = performance.now();
    if (drag?.moved) {
      // A heavy one drags behind.
      const pull = this.job && TRAITS[this.job.kind].heavy ? 0.2 : 0.42;
      const far = drag.x - pos.x;
      pos.x += far * (this.calm ? 1 : pull);
      pos.y += (drag.y - pos.y) * (this.calm ? 1 : pull);
      const lean = this.calm ? 0 : Math.max(-15, Math.min(15, far * 0.22));
      pos.r += (lean - pos.r) * 0.2;
    } else if (this.hangs && !this.calm && !gsap.isTweening(pos)) {
      const heavy = this.job && TRAITS[this.job.kind].heavy;
      pos.r = Math.sin(now / (heavy ? 640 : 420)) * (heavy ? 1.3 : 2.6);
    }
    this.put();
    this.look(now);
    this.followLetter();
  };

  /** The letter that the scene draws gets to the wall, and there it is ours. */
  private followLetter(): void {
    if (!this.atWall) return;
    const letter = this.parts.workerRoom.querySelector('.jh-letter') as Element;
    const { left, top, height } = letter.getBoundingClientRect();
    const { x, y } = this.toUnits({ clientX: left, clientY: top + height / 2 });
    if (x > this.at.wall + this.at.thick || getComputedStyle(letter).visibility === 'hidden')
      return;
    this.atWall(y);
  }

  /** The box, its rope and its cable where they are now. */
  private put(): void {
    const { box } = this.parts;
    const { x, y, r, s, o } = this.pos;
    const { k, x0, y0, top, hang, view } = this.at;
    const { w, h } = this.size;
    box.style.width = `${w * k}px`;
    box.style.height = `${h * k}px`;
    box.style.opacity = String(o);
    box.style.transform = `translate(${x0 + (x - w / 2) * k}px, ${y0 + (y - h) * k}px) rotate(${r}deg) scale(${s})`;

    const topOf = { x, y: y - h };
    this.rope.style.display = this.hangs && !this.cabled ? '' : 'none';
    this.rope.setAttribute('d', `M${hang.x} ${top - 20}L${topOf.x} ${topOf.y + 4}`);
    this.cable.style.display = this.cabled ? '' : 'none';
    if (!this.cabled) return;
    const rect = this.parts.page.rect();
    const wide = view === 'wide';
    const from = wide
      ? this.toUnits({ clientX: rect.right, clientY: rect.top + 40 * k })
      : { x: hang.x, y: this.toUnits({ clientX: 0, clientY: rect.bottom }).y };
    let end = { x: topOf.x, y: topOf.y + 4 };
    let bend = wide
      ? `${from.x + 90} ${top + 6} ${end.x - 40} ${top - 30}`
      : `${from.x} ${from.y + 60} ${end.x} ${end.y - 64}`;
    if (this.lent) {
      // It gets to the side of the box, so that it doesn't cross his face.
      const held = this.lent.getBoundingClientRect();
      const clientX = wide ? held.left + 3 : held.right - 3;
      end = this.toUnits({ clientX, clientY: held.top + held.height * 0.3 });
      bend = wide
        ? `${from.x + 70} ${from.y + 10} ${end.x - 70} ${end.y}`
        : `${from.x} ${from.y + 90} ${end.x + 70} ${end.y}`;
    }
    const d = `M${from.x} ${from.y}C${bend} ${end.x} ${end.y}`;
    const [ink, inside, plug] = Array.from(this.cable.children);
    for (const path of [ink, inside]) path.setAttribute('d', d);
    plug.setAttribute('cx', String(from.x));
    plug.setAttribute('cy', String(from.y));
  }

  /** The two of them look at the box, wherever it goes. */
  private look(now: number): void {
    if (this.pos.o < 0.5 || now - this.lookedAt < 90) return;
    this.lookedAt = now;
    const { left, top } = this.parts.stage.getBoundingClientRect();
    const { k, x0, y0 } = this.at;
    const at = {
      clientX: left + x0 + this.pos.x * k,
      clientY: top + y0 + (this.pos.y - this.size.h / 2) * k,
      pointerId: -1,
    };
    for (const room of [this.parts.mainRoom, this.parts.workerRoom]) {
      room.querySelector('svg')?.dispatchEvent(new PointerEvent('pointermove', at));
    }
  }

  // ── In the hand of the player ──
  /** Returns whether it was grabbed. */
  grab(event: PointerEvent): boolean {
    if (!this.job || this.drag || event.button) return false;
    const at = this.toUnits(event);
    const { x, y } = this.pos;
    this.drag = { id: event.pointerId, dx: x - at.x, dy: y - at.y, x, y, moved: false };
    this.start = { x: event.clientX, y: event.clientY };
    return true;
  }
  private start = { x: 0, y: 0 };

  /** Returns the place it is over, or null. Undefined while it is still only a tap. */
  move(event: PointerEvent): Place | null | undefined {
    const { drag } = this;
    if (!drag || drag.id !== event.pointerId) return undefined;
    const at = this.toUnits(event);
    if (!drag.moved) {
      const far = Math.hypot(event.clientX - this.start.x, event.clientY - this.start.y);
      if (far < DRAG_PX) return undefined;
      drag.moved = true;
      this.hangs = false;
      gsap.killTweensOf(this.pos);
      this.cues?.({ kind: 'lift' });
      if (!this.calm) this.letGoOfTheRope();
    }
    drag.x = at.x + drag.dx;
    drag.y = at.y + drag.dy;
    return this.over(at);
  }

  /** What is under the finger, or under the box if the finger is nowhere. */
  private over(at: Spot): Place | null {
    return (
      placeAt(this.at, at) ?? placeAt(this.at, { x: this.pos.x, y: this.pos.y - this.size.h / 2 })
    );
  }

  /** Lets go of it. `tap` if it never moved. Without a place it goes back to its rope. */
  drop(event: PointerEvent, cancelled = false): Place | 'tap' | null {
    const { drag } = this;
    if (!drag || drag.id !== event.pointerId) return null;
    this.drag = null;
    if (!drag.moved) return cancelled ? null : 'tap';
    const place = cancelled ? null : this.over(this.toUnits(event));
    if (!place) void this.backToRope();
    return place;
  }

  private to(vars: Partial<Pos>, duration: number, ease = 'power2.inOut'): Promise<void> {
    return new Promise((done) => {
      gsap.to(this.pos, {
        ...vars,
        duration: this.calm ? 0.001 : duration,
        ease,
        overwrite: true,
        onComplete: done,
      });
    });
  }

  private wait(seconds: number): Promise<void> {
    return new Promise((done) => gsap.delayedCall(this.calm ? 0.001 : seconds, done));
  }

  /** Where its foot goes for its middle to be there, at that size. */
  private centered({ x, y }: Spot, s: number): Pick<Pos, 'x' | 'y' | 's'> {
    // It shrinks from its top.
    return { x, y: y + this.size.h - (this.size.h * s) / 2, s };
  }

  private async backToRope(): Promise<void> {
    const { x, y } = this.at.hang;
    await this.to({ x, y, r: 0, s: 1, o: 1 }, 0.42, 'back.out(1.5)');
    this.hangs = true;
  }

  private letGoOfTheRope(): void {
    if (this.cabled) return;
    const { x, y } = this.at.hang;
    const loose = svgEl(this.parts.back, 'path', {
      class: 'six-rope',
      d: `M${x} ${this.at.top - 20}V${y - this.size.h}`,
    });
    gsap.to(loose, {
      y: -(y - this.at.top + 40),
      duration: 0.35,
      ease: 'power2.in',
      onComplete: () => loose.remove(),
    });
  }

  private release(): void {
    if (this.hangs && !this.calm) this.letGoOfTheRope();
    this.hangs = false;
    this.drag = null;
  }

  // ── What is told ──
  async hang(job: Job): Promise<void> {
    if (this.job === job) return; // it came back by itself
    const { x, y } = this.at.hang;
    this.job = job;
    this.cabled = TRAITS[job.kind].page;
    this.size = sizeOf(job);
    const { w, h } = this.size;
    const svg = this.parts.box.querySelector('svg') as SVGSVGElement;
    svg.setAttribute('viewBox', `${-w / 2} ${-h} ${w} ${h}`);
    drawJob(svg.querySelector('g') as SVGGElement, job);
    gsap.killTweensOf(this.pos);
    Object.assign(this.pos, { x, y: this.at.top - 60, r: 0, s: 1, o: 1 });
    this.hangs = true;
    const heavy = TRAITS[job.kind].heavy;
    void this.to(
      { y },
      heavy ? 1 : 0.8,
      heavy ? 'elastic.out(0.7, 0.5)' : 'elastic.out(0.9, 0.42)',
    );
    this.cues?.({ kind: 'fall' });
    await this.wait(0.42);
  }

  /** What the scenes draw as a plain box gets its picture. */
  private paint(room: HTMLElement, job: Job): void {
    for (const box of room.querySelectorAll('.jh-block-box > g, .jh-held-box > g'))
      paintJob(box, job);
  }

  async onMain(job: Job): Promise<void> {
    this.release();
    await this.to({ x: OVER_MAIN.x, y: OVER_MAIN.y, r: 0, s: 1 }, 0.26, 'power1.inOut');
    this.main.hang(boxOf(job), { y: OVER_MAIN.y });
    const down = this.main.dropOnMain();
    this.paint(this.parts.mainRoom, job);
    // The two boxes are in the same place: a frame with both is better than one with none.
    await this.wait(0.05);
    this.pos.o = 0;
    this.lent = this.parts.mainRoom.querySelector('.jh-block-box');
    await down;
    // The worker of this room is drawn too, though nobody sees him: his is not the one.
    this.lent = this.parts.mainRoom.querySelector('.jh-main-all .jh-held-box');
  }

  async offMain(): Promise<void> {
    this.job = null;
    this.lent = null;
    this.cabled = false;
    await this.main.thaw();
  }

  async inHands(): Promise<void> {
    this.release();
    await this.to({ ...this.centered(HANDS, 0.62), r: 0 }, 0.3, 'power2.in');
    await this.to({ ...this.centered(HANDS, 0.1), o: 0 }, 0.16, 'power1.in');
    this.sparks(HANDS);
    this.job = null;
    this.cabled = false;
  }

  async post(): Promise<void> {
    this.release();
    const { tube, wall } = this.at;
    const { classList } = this.parts.stage;
    await this.to(
      { ...this.centered({ x: tube.x - 24, y: tube.y }, 0.62), r: 0 },
      0.26,
      'power1.in',
    );
    classList.add('is-sucking');
    this.cues?.({ kind: 'knock' });
    await this.to({ ...this.centered({ x: wall - 20, y: tube.y }, 0.14), o: 0 }, 0.2, 'power2.in');
    classList.remove('is-sucking');
    this.job = null;
    if (this.calm) return;
    // Up the tube it goes.
    const lump = svgEl(this.parts.back, 'ellipse', {
      class: 'six-lump',
      cx: wall - 26,
      cy: tube.y - 30,
      rx: 19,
      ry: 30,
    });
    gsap.to(lump, {
      attr: { cy: this.at.top - 60 },
      duration: 0.34,
      ease: 'power1.in',
      onComplete: () => lump.remove(),
    });
    await this.wait(0.2);
  }

  async caught(job: Job): Promise<void> {
    this.parts.body.classList.add('is-loaded');
    const has = this.worker.handToWorker(boxOf(job));
    this.paint(this.parts.workerRoom, job);
    await has;
  }

  async answer(job: Job, label: string): Promise<void> {
    const sent = this.worker.deliver(label);
    this.parts.body.classList.remove('is-loaded');
    const atWall = new Promise<number>((done) => (this.atWall = done));
    const y = await Promise.race([atWall, sent.then(() => SLOT_Y)]);
    this.atWall = null;
    await this.mail({ x: this.at.wall - 6, y }, job.slot);
    await sent;
  }

  async giveBack(job: Job, later: boolean): Promise<void> {
    const over = this.worker.fumble();
    this.parts.body.classList.remove('is-loaded');
    if (later) return over;
    await this.wait(0.24);
    // The page pulls from its cable: it leaves his hands before it gets to the floor.
    const { classList } = this.parts.workerRoom;
    classList.add('is-pulled');
    void over.then(() => classList.remove('is-pulled'));
    await this.wait(0.2);
    const { tube, wall } = this.at;
    this.job = job;
    this.cabled = TRAITS[job.kind].page;
    this.size = sizeOf(job);
    Object.assign(this.pos, { ...this.centered({ x: wall - 20, y: tube.y }, 0.14), r: 0, o: 1 });
    this.cues?.({ kind: 'fumble' });
    await this.to(
      { ...this.centered({ x: tube.x - 60, y: tube.y }, 0.8), r: -20 },
      0.18,
      'power1.out',
    );
    await this.backToRope();
  }

  async cut(job: Job): Promise<void> {
    this.release();
    const { scissors } = this.at;
    await this.toScissors(0.78);
    await this.snip('is-shut');
    this.shout(scissors.x, scissors.y - 168, '¡chac!');
    this.cues?.({ kind: 'hit', force: 0.3 });
    const from = { x: this.pos.x, y: this.pos.y - 40 };
    this.pos.o = 0;
    this.job = null;
    this.cabled = false;
    await this.scatter(job, from);
  }

  private async toScissors(s: number): Promise<void> {
    const { scissors } = this.at;
    this.parts.tools.scissors.classList.add('is-open');
    await this.to({ ...this.centered({ x: scissors.x, y: scissors.y - 128 }, s), r: 0 }, 0.28);
  }

  private async snip(how: 'is-shut' | 'is-stuck'): Promise<void> {
    const { classList } = this.parts.tools.scissors;
    classList.remove('is-open');
    classList.add(how);
    this.cues?.({ kind: 'hit', force: 0.5 });
    await this.wait(0.12);
    gsap.delayedCall(0.4, () => classList.remove(how));
  }

  /** The box in pieces, and each piece to the pile next to main. */
  private async scatter(job: Job, from: Spot): Promise<void> {
    const { pile } = this.at;
    const before = [...this.piles.values()].reduce((n, some) => n + some.length, 0);
    const pieces = Array.from({ length: PIECES }, (_, i) => {
      const g = svgEl(this.parts.front, 'g', { class: 'six-piece' });
      svgEl(g, 'rect', { x: -15, y: -24, width: 30, height: 24, rx: 4 });
      svgEl(g, 'path', { d: 'M-15 -7H15' });
      const n = before + i;
      const row = Math.floor(n / 3);
      const x = pile.x + ((n % 3) - 1) * 33 + (row % 2) * 6;
      gsap.set(g, { x: from.x + ((i % 4) - 1.5) * 30, y: from.y - Math.floor(i / 4) * 28 });
      gsap
        .timeline()
        .to(g, { y: '-=26', rotation: (i - 3.5) * 14, duration: this.calm ? 0 : 0.14 })
        .to(g, {
          x,
          y: pile.y - row * 25,
          rotation: ((n * 37) % 9) - 4,
          duration: this.calm ? 0 : 0.34 + i * 0.03,
          ease: 'bounce.out',
        });
      return g;
    });
    this.piles.set(job.id, pieces);
    await this.wait(0.6);
  }

  pieces(job: Job, left: number): void {
    const pieces = this.piles.get(job.id);
    if (!pieces) return;
    while (pieces.length > Math.ceil(left * PIECES)) {
      const piece = pieces.pop();
      if (!piece) break;
      gsap.to(piece, {
        x: HANDS.x + 50,
        y: HANDS.y + 10,
        scale: 0.5,
        rotation: 0,
        duration: this.calm ? 0.001 : 0.26,
        ease: 'power1.in',
        onComplete: () => {
          piece.remove();
          this.sparks({ x: HANDS.x + 40, y: HANDS.y }, 3);
          this.cues?.({ kind: 'twinkle' });
        },
      });
    }
    if (!pieces.length) this.piles.delete(job.id);
  }

  async bin(): Promise<void> {
    this.release();
    await this.intoTrash();
    this.job = null;
    this.shout(this.at.trash.x, this.at.trash.y - 118, '¡afuera!');
  }

  private async intoTrash(): Promise<void> {
    const { trash } = this.at;
    const { classList } = this.parts.tools.trash;
    classList.add('is-open');
    await this.to({ ...this.centered({ x: trash.x, y: trash.y - 112 }, 0.5), r: 0 }, 0.28);
    await this.to(
      { ...this.centered({ x: trash.x, y: trash.y - 34 }, 0.3), o: 0 },
      0.18,
      'power2.in',
    );
    classList.remove('is-open');
    classList.add('is-hit');
    this.cues?.({ kind: 'hit', force: 0.35 });
    gsap.delayedCall(0.35, () => classList.remove('is-hit'));
  }

  async refuse(job: Job, place: Place): Promise<void> {
    this.release();
    const { scissors, trash } = this.at;
    if (place === 'trash') {
      await this.intoTrash();
      await this.wait(0.24);
      const { classList } = this.parts.tools.trash;
      classList.add('is-open');
      this.shout(trash.x, trash.y - 118, '¡epa!');
      this.cues?.({ kind: 'fumble' });
      this.pos.o = 1;
      await this.to(
        { ...this.centered({ x: trash.x, y: trash.y - 190 }, 0.8), r: 12 },
        0.24,
        'power2.out',
      );
      classList.remove('is-open');
    } else if (TRAITS[job.kind].solid) {
      await this.toScissors(0.78);
      await this.snip('is-stuck');
      // Over the box, that has letters on it.
      this.shout(scissors.x, scissors.y - 202, '¡clanc!');
      this.cues?.({ kind: 'knock' });
      if (!this.calm) this.pos.r = 9;
      await this.to({ r: 0 }, 0.34, 'elastic.out(1.6, 0.2)');
    } else {
      // It falls between the blades, and they close on nothing.
      await this.toScissors(0.8);
      await this.to(this.centered({ x: scissors.x, y: scissors.y - 92 }, 0.62), 0.16, 'power1.in');
      await this.snip('is-shut');
    }
    await this.backToRope();
  }

  land(job: Job): Promise<void> {
    return this.mail(HANDS, job.slot);
  }

  /** The answer goes to its hole of the page. */
  private mail(from: Spot, slot: Slot): Promise<void> {
    if (this.calm) return Promise.resolve();
    const to = this.holeOf(slot);
    const g = svgEl(this.parts.front, 'g', { class: 'six-mail' });
    svgEl(g, 'rect', { x: -24, y: -17, width: 48, height: 34, rx: 4 });
    svgEl(g, 'path', { d: 'M-23 -14L0 5L23 -14' });
    return new Promise((done) => {
      gsap
        .timeline({
          onComplete: () => {
            g.remove();
            this.sparks(to, 7);
            this.cues?.({ kind: 'deliver' });
            done();
          },
        })
        .set(g, { x: from.x, y: from.y, scale: 0.7 })
        .to(g, { x: to.x, duration: 0.46, ease: 'power1.inOut' }, 0)
        .to(g, { y: Math.min(from.y, to.y) - 46, scale: 1, duration: 0.23, ease: 'power1.out' }, 0)
        .to(g, { y: to.y, scale: 0.6, duration: 0.23, ease: 'power1.in' }, 0.23);
    });
  }

  yourTurn(what: 'box' | 'button' | null): void {
    // At the box he already looks, wherever it goes (`look`).
    if (what === 'button') this.main.listen('ear', this.holeOf('button'));
    else this.main.listen(what && 'close');
  }

  callThem(how: Call): void {
    this.main.callYou(how);
  }

  /** Whoever has something else to do at the party. */
  onCheer: () => void = () => undefined;

  cheer(share: number, jumps: boolean): void {
    this.onCheer();
    this.party = gsap.timeline();
    if (!share) return;
    if (jumps) this.main.celebrate('main');
    if (this.calm) return;
    // One thing after the other, and each bit when it falls: all at once held the page for 50 ms.
    this.party.call(() => this.worker.celebrate('worker'), [], 0.08);
    for (let turn = 0; turn < TURNS; turn++) {
      const falls = () => {
        for (let i = 0; i < BITS * share; i++) if ((i * 17) % TURNS === turn) this.letFall(i);
      };
      this.party.call(falls, [], 0.2 + turn / 20);
    }
  }

  private letFall(i: number): void {
    const { content, top } = this.at;
    const x = content.x + ((i * 0.618) % 1) * content.w;
    const bit = svgEl(this.parts.front, 'rect', {
      class: 'six-confetti',
      x: -6,
      y: -4,
      width: 13,
      height: 8,
      rx: 2,
      fill: CONFETTI[i % CONFETTI.length],
    });
    gsap.fromTo(
      bit,
      { x, y: top - 30, rotation: i * 40 },
      {
        x: x + ((i * 53) % 90) - 45,
        y: content.y + content.h + 40,
        rotation: i * 40 + 420,
        duration: 1.5 + ((i * 29) % 10) / 10,
        ease: 'power1.in',
        onComplete: () => bit.remove(),
      },
    );
  }

  dress(): void {
    if (this.calm) return this.hangFlags();
    // Once they have both jumped: it is one more thing to draw in that same moment.
    this.party?.call(
      () => {
        this.hangFlags();
        this.strings.forEach((string, i) => {
          const ease = 'elastic.out(0.8, 0.6)';
          gsap.from(string, { y: -130, duration: 1.1, delay: i * 0.12, ease });
        });
      },
      [],
      0.14,
    );
  }

  /** From side to side of each room, right under the ceiling. */
  private hangFlags(): void {
    gsap.killTweensOf(this.strings);
    for (const string of this.strings) string.remove();
    this.strings = [this.parts.mainRoom, this.parts.workerRoom].map((room) => {
      const svg = room.querySelector('svg') as SVGSVGElement;
      const { x, y, width } = svg.viewBox.baseVal;
      const string = svgEl(svg, 'g', { class: 'six-flags' });
      svg.querySelector('.jh-back')?.after(string);
      const pieces = Math.max(1, Math.round(width / STRING.long));
      const long = width / pieces;
      const { sag, flags } = STRING;
      for (let piece = 0; piece < pieces; piece++) {
        const from = x + piece * long;
        const top = y + 12;
        svgEl(string, 'path', { d: `M${from} ${top}q${long / 2} ${sag * 2} ${long} 0` });
        for (let i = 0; i < flags; i++) {
          const t = (i + 0.5) / flags;
          const lean = (Math.atan2(sag * 4 * (1 - 2 * t), long) * 180) / Math.PI;
          svgEl(string, 'path', {
            d: 'M-14 0H14L0 27Z',
            fill: FLAGS[(piece * flags + i) % FLAGS.length],
            transform: `translate(${from + t * long} ${top + sag * 4 * t * (1 - t)}) rotate(${lean})`,
          });
        }
      }
      return string;
    });
  }

  private sparks({ x, y }: Spot, n = 6): void {
    if (this.calm) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.5;
      const spark = svgEl(this.parts.front, 'path', {
        class: 'jh-spark',
        d: 'M0 -8L2.4 -2.4L8 0L2.4 2.4L0 8L-2.4 2.4L-8 0L-2.4 -2.4Z',
      });
      gsap.fromTo(
        spark,
        { x, y, scale: 0.5, opacity: 1 },
        {
          x: x + Math.cos(a) * 44,
          y: y + Math.sin(a) * 44,
          scale: 1,
          opacity: 0,
          duration: 0.5,
          ease: 'power2.out',
          onComplete: () => spark.remove(),
        },
      );
    }
  }

  /** The same letters as the ones of the scene. */
  private shout(x: number, y: number, text: string): void {
    const word = svgEl(this.parts.front, 'text', {
      class: 'jh-pop',
      x,
      y,
      'text-anchor': 'middle',
    });
    word.textContent = text;
    gsap
      .timeline({ onComplete: () => word.remove() })
      .fromTo(
        word,
        { opacity: 0, scale: 0.7, transformOrigin: '50% 50%' },
        { opacity: 1, scale: 1, duration: this.calm ? 0 : 0.2, ease: 'back.out(2.2)' },
      )
      .to(word, { opacity: 0, y: this.calm ? 0 : -24, duration: 0.35 }, '+=0.6');
  }
}
