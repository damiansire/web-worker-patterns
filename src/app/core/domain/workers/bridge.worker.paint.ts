import { BRIDGE, Point, WAY } from '../bridge';
import { Doing, DROP, FALL_MS, HOP_MS, News, Order, Walker } from './bridge.worker.logic';
import { realTime, ThreadTime } from './offscreen-canvas.worker.logic';

/** A worker has neither the CSS nor the drawings of the page: it is given what it needs of them. */
export interface WalkerLook {
  /** Outlines of the worker of the levels, in the units of that drawing: its feet are at zero. */
  body: string;
  dome: string;
  ink: string;
  skin: string;
  dark: string;
  light: string;
  white: string;
  hat: string;
  brim: string;
  gold: string;
  cheek: string;
  /** The sign over his head when it was main who told him. */
  told: string;
  /** Whoever asked for less motion: he walks, but he does not bob nor breathe. */
  calm: boolean;
}

/** How a piece of the drawing is, in this frame. Everything is measured from how he stands. */
interface Pose {
  lift: number;
  lean: number;
  tall: number;
  /** Where his feet are in a step. Null: together. */
  step: number | null;
  /** How much each arm is raised, in radians. */
  arms: readonly [number, number];
  /** Where he looks, from -1 to 1. */
  eyes: Point;
  /** Null: he is seen from behind. */
  face: 'calm' | 'shut' | 'scared' | 'angry' | null;
}

type Mark = 'arrow' | 'ask' | 'grumble';

/** The worker of the levels is this big on the bridge. */
const SIZE = 0.46;
const LINE = 5.2;
const THIN = 4;
const FULL = Math.PI * 2;
/** With this much of him under the water, only the helmet and the eyes are out. */
const DEEP = 36;
const SUNK = DROP + 92;
const SIGN_MS = 750;
const GRUMBLE_MS = 1500;
const ANGRY_MS = 3200;
const HOLDS_MAP = -0.9;

const STANDING: Pose = {
  lift: 0,
  lean: 0,
  tall: 1,
  step: null,
  arms: [0, 0],
  eyes: { x: 0.35, y: 0.1 },
  face: 'calm',
};

/** Whether he was told to go another way, and not only to correct his course. */
const isTurn = (a: Point, b: Point) => a.x * b.x + a.y * b.y < 0.7;

/**
 * The worker of lesson 14 painting himself on the bridge, frame by frame in his own thread. The
 * bridge is a drawing of the page; the canvas over it has nothing but him.
 */
export class BridgePainter {
  private readonly walker = new Walker(WAY);
  private readonly body: Path2D;
  private readonly dome: Path2D;
  private frameId = 0;
  private lastFrameAt = 0;
  /** He breathes and blinks: the clocks are running. */
  private alive = false;
  private lastSaid: Doing = 'stand';
  /** Where he turns, over his head, and who knew it. */
  private sign: { heading: Point; byMap: boolean; at: number; side: number } | null = null;
  private mapAt = -Infinity;
  private now = 0;

  constructor(
    private readonly ctx: OffscreenCanvasRenderingContext2D,
    private readonly scale: number,
    private readonly look: WalkerLook,
    private readonly tell: (news: News) => void,
    private readonly time: ThreadTime = realTime,
  ) {
    this.body = new Path2D(look.body);
    this.dome = new Path2D(look.dome);
    this.now = time.now();
    this.paint();
  }

  run(): void {
    this.alive = !this.look.calm;
    this.wake();
  }

  /** What he started he finishes, but he does not move by himself any more. */
  stop(): void {
    this.alive = false;
  }

  hear(order: Order): void {
    const { heading, doing } = this.walker;
    this.walker.hear(order);
    if (this.walker.doing === 'walk' && (doing === 'stand' || isTurn(heading, this.walker.heading)))
      this.turns(false);
    this.wake();
  }

  giveMap(has: boolean): void {
    this.walker.hasMap = has;
    this.walker.fell = false; // he has better things to look at
    this.mapAt = this.time.now();
    this.wake();
  }

  private turns(byMap: boolean): void {
    const at = this.time.now();
    this.sign = { heading: this.walker.heading, byMap, at, side: this.roomySide() };
  }

  /** Where there is room for a bubble: behind him, if he is not at the edge of the drawing. */
  private roomySide(): number {
    const { at, heading } = this.walker;
    return at.x < 110 ? 1 : at.x > 430 ? -1 : heading.x < -0.3 ? 1 : -1;
  }

  private wake(): void {
    if (this.frameId) return;
    this.lastFrameAt = this.time.now();
    const frame = () => {
      this.now = this.time.now();
      const { turns, doing } = this.walker;
      this.walker.tick(this.now - this.lastFrameAt);
      this.lastFrameAt = this.now;
      if (this.walker.turns > turns) this.turns(true);
      else if (this.walker.doing === 'walk' && doing !== 'walk') this.turns(false);
      this.paint();
      this.say();
      this.frameId = this.isStill() ? 0 : this.time.onNextFrame(frame);
    };
    this.frameId = this.time.onNextFrame(frame);
  }

  private say(): void {
    const { doing, at, trip, turns } = this.walker;
    if (doing === 'stand' && this.lastSaid === 'stand') return;
    this.lastSaid = doing;
    this.tell({ doing, at, trip, turns, time: this.now });
  }

  private isStill(): boolean {
    return !this.alive && this.walker.doing === 'stand' && this.walker.sinceMs > ANGRY_MS;
  }

  // ── What is painted ──

  private paint(): void {
    const { ctx, walker } = this;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.clearRect(0, 0, BRIDGE.width, BRIDGE.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const { x, y } = walker.at;
    switch (walker.doing) {
      case 'stand':
        this.worker(x, y, this.standing());
        if (walker.fell && walker.sinceMs < GRUMBLE_MS) this.bubble('grumble', walker.sinceMs);
        break;
      case 'walk':
        this.worker(x, y, this.walking());
        break;
      case 'air':
        this.worker(x, y, this.onAir());
        if (walker.sinceMs > 150) this.bubble('ask', walker.sinceMs - 150);
        break;
      case 'fall':
        this.falling();
        break;
      case 'swim':
        this.swimming();
        break;
      case 'hop':
        this.hopping();
    }
    const sign = this.sign;
    if (!sign || walker.doing !== 'walk') return;
    const ms = this.now - sign.at;
    if (ms < SIGN_MS) this.bubble('arrow', ms, sign);
  }

  private standing(): Pose {
    const { sinceMs, fell, landed } = this.walker;
    const { calm } = this.look;
    if (fell && sinceMs < ANGRY_MS) {
      const shake = calm || sinceMs > 900 ? 0 : Math.sin(sinceMs / 32) * 0.05;
      return { ...STANDING, lean: shake, arms: [0.5, 0.5], eyes: { x: 0, y: -0.4 }, face: 'angry' };
    }
    const breath = calm ? 0 : Math.sin(sinceMs / 430) * 0.012;
    const pose = { ...STANDING, tall: 1 + breath };
    if (landed && sinceMs < 1100) {
      const hop = calm || sinceMs > 560 ? 0 : Math.abs(Math.sin((sinceMs / 280) * Math.PI)) * 13;
      return { ...pose, lift: hop, arms: [2.3, 2.3], eyes: { x: 0.2, y: -0.3 } };
    }
    if (this.walker.hasMap && this.now - this.mapAt < 1600) {
      return { ...pose, eyes: { x: 0, y: 1 } }; // reading it
    }
    return !calm && sinceMs % 3400 > 3290 ? { ...pose, face: 'shut' } : pose;
  }

  private walking(): Pose {
    const { walked, heading } = this.walker;
    const step = walked / 11;
    const swing = Math.sin(step) * 0.42;
    return {
      ...STANDING,
      step,
      lift: this.look.calm ? 0 : Math.abs(Math.sin(step)) * 3,
      lean: Math.abs(heading.x) * 0.06,
      arms: [0.3 + swing, 0.3 - swing],
      eyes: { x: Math.abs(heading.x) * 0.9, y: heading.y * 0.8 },
      face: heading.y < -0.6 ? null : 'calm',
    };
  }

  /** He still walks, and there is nothing under his feet. */
  private onAir(): Pose {
    const { sinceMs } = this.walker;
    const wave = Math.sin(sinceMs / 38) * 0.35;
    return {
      ...STANDING,
      step: sinceMs / 24,
      arms: [1.5 + wave, 1.5 - wave],
      eyes: { x: 0.2, y: sinceMs > 170 ? 1 : 0 },
      face: 'scared',
    };
  }

  private falling(): void {
    const { at, heading, sinceMs } = this.walker;
    const t = Math.min(1, sinceMs / FALL_MS);
    const behind = heading.y < -0.6;
    // On the far side it is the bridge that hides him, not the water.
    const water = behind ? 88 : Math.min(at.y + DROP, 282);
    this.over(water, () =>
      this.worker(at.x, at.y + SUNK * t * t, { ...this.onAir(), arms: [2.5, 2.5], lean: 0.12 * t }),
    );
    const wet = (t - 0.5) * 2;
    if (wet > 0 && !behind) this.splash(at.x, water, wet);
  }

  private swimming(): void {
    const { ctx } = this;
    const { at, sinceMs } = this.walker;
    const up = Math.min(1, sinceMs / 220);
    const bob = this.look.calm ? 0 : Math.sin(sinceMs / 90) * 1.6;
    ctx.save();
    // Under the bridge he is not seen.
    ctx.beginPath();
    ctx.rect(0, 0, BRIDGE.width, BRIDGE.height);
    ctx.rect(218, 86, 64, 164);
    ctx.clip('evenodd');
    this.splash(at.x, at.y, 1 + sinceMs / 420);
    this.over(at.y, () =>
      this.worker(at.x, at.y + DEEP + (SUNK - DEEP) * (1 - up) + bob, {
        ...STANDING,
        eyes: { x: 0.5, y: -0.2 },
        face: 'angry',
      }),
    );
    this.ring(at.x, at.y, 27, 7, 0.7);
    ctx.restore();
  }

  private hopping(): void {
    const { at, sinceMs } = this.walker;
    const t = Math.min(1, sinceMs / HOP_MS);
    const y = at.y + DEEP * (1 - t) - 4 * 26 * t * (1 - t);
    const hop = () =>
      this.worker(at.x, y, {
        ...STANDING,
        arms: [1.6, 1.6],
        face: 'angry',
        tall: 1 + 0.08 * (1 - t),
      });
    this.drops(at.x, y - 20, t * 0.8);
    if (t < 0.3) this.over(at.y + 4, hop);
    else hop();
  }

  /** Only what is over the water. */
  private over(water: number, draw: () => void): void {
    const { ctx } = this;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-50, -200, BRIDGE.width + 100, 200 + water);
    ctx.clip();
    draw();
    ctx.restore();
  }

  private splash(x: number, y: number, t: number): void {
    if (t >= 2) return;
    this.ring(x, y, 20 + 34 * t, 6 + 9 * t, Math.max(0, 1 - t / 2));
    this.ring(x, y, 10 + 24 * t, 3 + 6 * t, Math.max(0, 1 - t / 1.6));
    this.drops(x, y, t / 1.4);
  }

  private ring(x: number, y: number, wide: number, high: number, seen: number): void {
    const { ctx, look } = this;
    ctx.globalAlpha = seen;
    ctx.beginPath();
    ctx.ellipse(x, y, wide, high, 0, 0, FULL);
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = look.white;
    ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = look.ink;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  private drops(x: number, y: number, t: number): void {
    if (t >= 1 || t <= 0) return;
    const { ctx, look } = this;
    ctx.fillStyle = look.white;
    ctx.strokeStyle = look.ink;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 7; i++) {
      const angle = -Math.PI / 2 + (i - 3) * 0.36;
      const far = 34 + (i % 3) * 13;
      ctx.beginPath();
      ctx.arc(
        x + Math.cos(angle) * far * t * 1.3,
        y + Math.sin(angle) * far * t * 1.9 + 62 * t * t,
        3.6 - t * 1.4,
        0,
        FULL,
      );
      ctx.fill();
      ctx.stroke();
    }
  }

  private worker(x: number, y: number, pose: Pose): void {
    const { ctx, look, walker } = this;
    const behind = pose.face === null;
    const onFloor = walker.doing === 'stand' || walker.doing === 'walk';
    ctx.save();
    ctx.translate(x, y);
    if (onFloor) {
      ctx.globalAlpha = 0.16;
      this.oval(0, 1, 62 * SIZE, 10 * SIZE, look.ink);
      ctx.globalAlpha = 1;
    }
    ctx.translate(0, -pose.lift);
    ctx.scale((walker.heading.x < -0.3 ? -SIZE : SIZE) * (2 - pose.tall), SIZE * pose.tall);
    ctx.rotate(pose.lean);
    ctx.strokeStyle = look.ink;

    this.foot(-26, pose.step);
    this.foot(30, pose.step === null ? null : pose.step + Math.PI);
    // Seen from behind, what he carries is at the other side of him.
    if (behind && walker.hasMap) this.map();
    if (!walker.hasMap || behind) this.arm(-54, 1, pose.arms[0]);
    ctx.lineWidth = LINE;
    ctx.fillStyle = look.skin;
    ctx.fill(this.body);
    ctx.stroke(this.body);
    if (!behind) this.oval(8, -42, 34, 28, look.light);
    if (walker.hasMap && !behind) {
      this.map();
      this.arm(-54, 1, HOLDS_MAP);
      this.arm(58, -1, HOLDS_MAP);
    } else {
      this.arm(58, -1, pose.arms[1]);
    }
    if (pose.face !== null) this.face(pose.face, pose.eyes);
    this.helmet(!behind);
    ctx.restore();
  }

  private foot(x: number, step: number | null): void {
    const { look } = this;
    const [ahead, up] =
      step === null ? [0, 0] : [Math.sin(step) * 17, Math.max(0, Math.cos(step)) * 15];
    this.oval(x + ahead, -2 - up, 20, 10, look.dark, LINE);
  }

  /** It hangs from the shoulder. `side`: 1 for the left one of the drawing, -1 for the right one. */
  private arm(shoulder: number, side: 1 | -1, raised: number): void {
    const { ctx, look } = this;
    ctx.save();
    ctx.translate(shoulder, -72);
    ctx.rotate(raised * side);
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-14, 10, -20, 28, -16, 46);
    ctx.lineWidth = 19;
    ctx.stroke();
    ctx.lineWidth = 10;
    ctx.strokeStyle = look.skin;
    ctx.stroke();
    ctx.strokeStyle = look.ink;
    this.oval(-16, 48, 12, 12, look.dark, LINE);
    ctx.restore();
  }

  /** Open in his hands, with the turns of the bridge on it. */
  private map(): void {
    const { ctx, look } = this;
    const t = Math.min(1, (this.now - this.mapAt) / 260);
    ctx.save();
    ctx.translate(2, -40 - 150 * (1 - t) ** 2);
    ctx.beginPath();
    ctx.moveTo(-38, -22);
    ctx.lineTo(-13, -28);
    ctx.lineTo(13, -22);
    ctx.lineTo(38, -28);
    ctx.lineTo(38, 22);
    ctx.lineTo(13, 28);
    ctx.lineTo(-13, 22);
    ctx.lineTo(-38, 28);
    ctx.closePath();
    ctx.fillStyle = look.white;
    ctx.fill();
    ctx.lineWidth = LINE;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-26, 12);
    ctx.lineTo(0, 12);
    ctx.lineTo(0, -12);
    ctx.lineTo(26, -12);
    ctx.lineWidth = 6.5;
    ctx.stroke();
    ctx.restore();
  }

  private face(face: 'calm' | 'shut' | 'scared' | 'angry', eyes: Point): void {
    const { ctx, look } = this;
    ctx.save();
    ctx.translate(10, -96);
    for (const [x, r] of [
      [-20, 11.5],
      [20, 14.5],
    ]) {
      if (face === 'shut') {
        ctx.beginPath();
        ctx.moveTo(x - r, 2);
        ctx.quadraticCurveTo(x, 8, x + r, 2);
        ctx.lineWidth = LINE;
        ctx.stroke();
        continue;
      }
      this.oval(x, 0, r, r * 1.12, look.white, THIN);
      const [px, py] = [x + eyes.x * r * 0.42, eyes.y * r * 0.46];
      this.oval(px, py, r * 0.52, r * 0.52, look.ink);
      this.oval(px + r * 0.18, py - r * 0.22, r * 0.18, r * 0.18, look.white);
    }
    const [out, inn] = {
      calm: [-20, -21],
      shut: [-20, -21],
      scared: [-20, -29],
      angry: [-27, -13],
    }[face];
    ctx.lineWidth = LINE;
    ctx.beginPath();
    ctx.moveTo(-32, out);
    ctx.quadraticCurveTo(-22, (out + inn) / 2 - 4, -10, inn);
    ctx.moveTo(9, inn);
    ctx.quadraticCurveTo(21, (out + inn) / 2 - 5, 34, out - 2);
    ctx.stroke();
    ctx.globalAlpha = 0.5;
    this.oval(-26, 18, 9, 5, look.cheek);
    this.oval(34, 16, 10, 5, look.cheek);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    if (face === 'scared') {
      this.oval(6, 27, 8, 10, look.ink);
    } else {
      const [ends, middle] = face === 'angry' ? [29, 18] : [20, 30];
      ctx.moveTo(-5, ends);
      ctx.quadraticCurveTo(6, middle, 17, ends);
      ctx.stroke();
    }
    ctx.restore();
  }

  private helmet(front: boolean): void {
    const { ctx, look } = this;
    ctx.save();
    ctx.translate(8, -138);
    ctx.lineWidth = LINE;
    ctx.fillStyle = look.hat;
    ctx.fill(this.dome);
    ctx.stroke(this.dome);
    ctx.beginPath();
    ctx.roundRect(-62, 0, 124, 13, 6);
    ctx.fillStyle = look.brim;
    ctx.fill();
    ctx.stroke();
    if (front) this.oval(0, -22, 9.5, 9.5, look.gold, THIN);
    ctx.restore();
  }

  private oval(x: number, y: number, rx: number, ry: number, fill: string, line = 0): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, FULL);
    ctx.fillStyle = fill;
    ctx.fill();
    if (!line) return;
    ctx.lineWidth = line;
    ctx.stroke();
  }

  /** Beside his head, at the side where there is room. */
  private bubble(mark: Mark, ms: number, sign?: { heading: Point; byMap: boolean; side: number }) {
    const { ctx, look } = this;
    const { at } = this.walker;
    const side = sign?.side ?? this.roomySide();
    const pop = look.calm ? 1 : Math.min(1, 0.55 + ms / 220);
    ctx.save();
    ctx.translate(at.x + side * 54, Math.max(25, at.y - 88));
    ctx.scale(pop, pop);
    ctx.strokeStyle = look.ink;
    ctx.lineWidth = 2.4;
    ctx.fillStyle = sign && !sign.byMap ? look.told : look.white;
    // The tail first: the box covers where it is born.
    ctx.beginPath();
    ctx.moveTo(-side * 8, 10);
    ctx.lineTo(-side * 30, 26);
    ctx.lineTo(-side * 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-23, -20, 46, 40, 11);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    if (mark === 'arrow') {
      ctx.rotate(Math.atan2(sign!.heading.y, sign!.heading.x));
      ctx.moveTo(-12, 0);
      ctx.lineTo(12, 0);
      ctx.moveTo(3, -9);
      ctx.lineTo(12, 0);
      ctx.lineTo(3, 9);
    } else if (mark === 'ask') {
      ctx.moveTo(-7, -5);
      ctx.bezierCurveTo(-7, -15, 8, -15, 8, -5);
      ctx.bezierCurveTo(8, 1, 0, 0, 0, 6);
      ctx.moveTo(0, 13);
      ctx.lineTo(0, 13.1);
    } else {
      ctx.lineWidth = 3.4;
      for (let turn = 0; turn < 15; turn += 0.4) {
        const far = 1 + turn * 0.9;
        ctx.lineTo(Math.cos(turn) * far, Math.sin(turn) * far * 0.9);
      }
    }
    ctx.stroke();
    ctx.restore();
  }
}
