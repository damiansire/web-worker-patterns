import {
  AIR,
  clamp,
  flight,
  handFor,
  jugglePoint,
  offTheSign,
  Point,
  SLOTS,
  slotFor,
  spread,
} from './scene.physics';
import { svgEl } from './scene.svg';

/**
 * What main juggles. Every ball is a touch of yours: it comes out of your finger, he catches it,
 * it goes around a couple of times and it is done. The ones made while he was busy could not be
 * drawn then: when he comes back they show up all together, numbered and where you made them, and
 * he takes them one by one. A ball is never left on the floor: it would look like a lost touch.
 */
export interface Balls {
  /** The touches that waited for him, in the order they were made, where they were made. */
  fill(spots: readonly Point[]): void;
  /** He takes the ones that waited, one at a time and in order. */
  take(): void;
}

export interface Juggling extends Balls {
  /** A touch that he answers right away. */
  toss(from: Point): void;
  /** He needs his hands for something else, or he has them back. */
  hands(free: boolean): void;
  /** `dt` seconds later. */
  step(dt: number): void;
  /** Nothing is halfway to anywhere. */
  quiet(): boolean;
  /** Takes away every touch, right now. */
  clear(): void;
}

/** Turns per second. */
const RATE = 0.62;
/** From the finger to his hand, in seconds. */
const FLIGHT_S = 0.36;
/** Times he throws each one before it is done. */
const THROWS = 2;
/** Without motion, a ball stays in its place over his head for this long. */
const CALM_S = 2.4;
/** Of the ones that waited, how long after the one before he takes the next. */
const NEXT_S = 0.34;
const GROW_S = 0.16;
const END_S = 0.2;
const BALL_R = 16;
/** So that the numbers of two of them can be read. */
const APART = 35;
/** The places of the ones he starts with, evenly spread. */
const HIS = [0, 3, 6];

const POINTER = 'M-5 -8.5L-5 7.5L-0.8 3.4L2.2 9.6L5.4 8L2.4 2L8 1.6Z';

interface Ball {
  g: SVGGElement;
  /**
   * It `waits` where it was made, `flies` to his hand, goes `round` and `ends`. The ones he started
   * with are put `away` when he needs his hands, and come back after.
   */
  mode: 'waits' | 'flies' | 'round' | 'ends' | 'away';
  /** Its place in the turn. Until he catches it, or when there is no room for it, -1. */
  slot: number;
  /** Seconds in this mode. */
  age: number;
  /** Seconds until he takes it, from when he starts taking them. */
  turnIn: number;
  /** Times that he will still throw it. */
  throws: number;
  phase: number;
  /** How far it still is from its place, in turns. */
  off: number;
  /** Where it comes from and where it is, from the middle point between his hands. */
  from: Point;
  at: Point;
  size: number;
}

const HERE: Point = { x: 0, y: 0 };

export function createBalls(
  layers: { front: SVGGElement; back: SVGGElement },
  /** The middle point between his hands. */
  center: () => Point,
  {
    calm,
    his,
    onTake,
    onHand,
    onDone,
  }: {
    calm: boolean;
    /** He starts with some, and never runs out of them. */
    his: boolean;
    /** He takes the one number `n`, from 0, of the ones that waited. */
    onTake: (n: number) => void;
    /** A ball got to his left hand, or left the right one. */
    onHand: (hand: 'left' | 'right') => void;
    onDone: (at: Point) => void;
  },
): Juggling {
  let balls: Ball[] = [];
  /** Turns gone since the beginning. */
  let turn = 0;
  let free = true;
  let taking = false;
  /** Of the ones that waited, how many he took. */
  let took = 0;

  const add = (ball: Partial<Ball>, label = ''): Ball => {
    const g = svgEl(layers.front, 'g', { class: 'jh-ball' });
    svgEl(g, 'circle', { class: 'jh-ball-fill', r: BALL_R });
    if (label) {
      const text = svgEl(g, 'text', { class: 'jh-ball-text', y: 7, 'text-anchor': 'middle' });
      text.textContent = label;
    } else {
      svgEl(g, 'path', { class: 'jh-ball-glyph', d: POINTER });
    }
    const made: Ball = {
      g,
      mode: 'waits',
      slot: -1,
      age: 0,
      turnIn: 0,
      throws: THROWS,
      phase: 0,
      off: 0,
      from: HERE,
      at: HERE,
      size: 0,
      ...ball,
    };
    balls.push(made);
    return made;
  };
  const remove = (ball: Ball) => {
    ball.g.remove();
    balls = balls.filter((b) => b !== ball);
  };
  const become = (ball: Ball, mode: Ball['mode']) => {
    ball.mode = mode;
    ball.age = 0;
    if (mode === 'ends') ball.slot = -1;
  };
  /** When in the turn a ball is in that hand. */
  const phaseOf = (hand: number) => (hand < 0 ? AIR : 0);
  const isHis = (ball: Ball) => ball.throws === Infinity;
  const waiting = () => balls.filter((ball) => ball.mode === 'waits');

  const fromHands = (at: Point): Point => {
    const c = center();
    return { x: at.x - c.x, y: at.y - c.y };
  };
  /** Where it goes in the turn. Without motion, still over his head, and in order. */
  const goRound = (ball: Ball, dt: number) => {
    if (calm) return jugglePoint(AIR * (1 - (ball.slot + 0.5) / SLOTS));
    // From the hand that caught it, a bit faster or slower until it is in its place.
    ball.off -= clamp(ball.off, -dt * RATE, dt * RATE * 0.6);
    ball.phase = turn + ball.slot / SLOTS + ball.off;
    return jugglePoint(ball.phase);
  };
  /** Whether it passed by a `phase` of the turn since it was at `before`. */
  const passed = (ball: Ball, before: number, phase: number) =>
    Math.floor(ball.phase - phase) > Math.floor(before - phase);

  /** He takes it: from here on it has a place in the turn. */
  const catchIt = (ball: Ball) => {
    const taken = new Set(balls.map((b) => b.slot));
    ball.slot = calm
      ? [...Array(SLOTS).keys()].findIndex((slot) => !taken.has(slot))
      : slotFor(taken, turn + FLIGHT_S * RATE, phaseOf(handFor(ball.from)));
    if (!calm) become(ball, 'flies');
    else become(ball, ball.slot < 0 ? 'ends' : 'round');
  };

  const finish = (ball: Ball) => {
    const c = center();
    onDone({ x: c.x + ball.at.x, y: c.y + ball.at.y });
    become(ball, 'ends');
  };

  /** One ball, `dt` seconds later. */
  const move = (ball: Ball, dt: number) => {
    ball.age += dt;
    const grown = calm ? 1 : Math.min(1, ball.age / GROW_S);
    const before = ball.phase;
    // One that ends behind him ends there.
    let behind = ball.g.parentNode === layers.back;
    switch (ball.mode) {
      case 'waits':
        ball.size = grown;
        if (!taking || !free || (ball.turnIn -= dt) > 0) break;
        onTake(took++);
        catchIt(ball);
        break;
      case 'flies': {
        const p = Math.min(1, ball.age / FLIGHT_S);
        const hand = handFor(ball.from);
        ball.size = Math.max(ball.size, grown);
        ball.at = flight(ball.from, { x: hand, y: 0 }, p * (2 - p));
        if (p < 1) break;
        onHand(hand < 0 ? 'left' : 'right');
        // No room for one more: it ends in his hand.
        if (ball.slot < 0) {
          finish(ball);
          break;
        }
        const place = turn + ball.slot / SLOTS;
        const off = phaseOf(hand) - place;
        ball.off = off - Math.round(off);
        ball.phase = place + ball.off;
        become(ball, 'round');
        break;
      }
      case 'round': {
        const place = goRound(ball, dt);
        ({ behind } = place);
        ball.at = place;
        ball.size = 1;
        if (calm) {
          if (!isHis(ball) && ball.age > CALM_S) become(ball, 'ends');
          break;
        }
        if (passed(ball, before, 0)) onHand('right');
        if (!passed(ball, before, AIR)) break;
        onHand('left');
        if (--ball.throws > 0) break;
        // It ends in his hand, and not behind it.
        behind = false;
        finish(ball);
        break;
      }
      case 'ends':
        ball.size = calm ? 0 : Math.max(0, 1 - ball.age / END_S);
        if (!ball.size) return remove(ball);
        break;
      case 'away':
        ball.size = calm ? 0 : Math.max(0, ball.size - dt / END_S);
        goRound(ball, dt);
        // It comes back from behind him, when its turn comes.
        if (free && (calm || passed(ball, before, 0))) become(ball, 'round');
        break;
    }
    const layer = behind ? layers.back : layers.front;
    if (ball.g.parentNode !== layer) layer.append(ball.g);
    const c = center();
    ball.g.setAttribute(
      'transform',
      `translate(${(c.x + ball.at.x).toFixed(1)} ${(c.y + ball.at.y).toFixed(1)}) scale(${ball.size.toFixed(3)})`,
    );
  };

  const take = () => {
    taking = true;
    waiting().forEach((ball, i) => (ball.turnIn = calm ? 0 : i * NEXT_S));
  };

  if (his) for (const slot of HIS) add({ mode: 'round', slot, throws: Infinity });

  return {
    toss(spot) {
      const from = offTheSign(fromHands(spot));
      const first = waiting();
      const ball = add({ from, at: from });
      if (!free) {
        become(ball, 'ends');
      } else if (first.length) {
        // The ones that waited go before it.
        if (!taking) take();
        ball.turnIn = Math.max(...first.map((b) => b.turnIn)) + (calm ? 0 : NEXT_S);
      } else {
        catchIt(ball);
      }
      move(ball, 0);
    },
    fill(spots) {
      waiting().forEach(remove);
      taking = false;
      took = 0;
      spread(spots.slice(0, SLOTS).map(fromHands), APART).forEach((from, i) =>
        move(add({ from, at: from }, String(i + 1)), 0),
      );
    },
    take,
    hands(isFree) {
      free = isFree;
      if (free) return;
      for (const ball of balls) {
        if (isHis(ball)) become(ball, 'away');
        else if (ball.mode !== 'ends') become(ball, 'ends');
      }
    },
    step(dt) {
      turn += dt * RATE;
      for (const ball of [...balls]) move(ball, dt);
    },
    quiet: () => balls.every((ball) => ball.mode === 'away' && !ball.size),
    clear() {
      taking = false;
      for (const ball of balls) {
        if (!isHis(ball)) remove(ball);
        else if (ball.mode === 'away') ball.size = 0;
        if (isHis(ball)) move(ball, 0);
      }
    },
  };
}
