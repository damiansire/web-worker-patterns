import { distance, hasFloor, nearest, nextStop, Point, pointAt, Way, wayLength } from '../bridge';

/** `air`: he walked off the edge and did not notice yet. `swim`: only his helmet is seen. */
export type Doing = 'stand' | 'walk' | 'air' | 'fall' | 'swim' | 'hop';

/** What main tells the walker. */
export interface Order {
  /** Walk towards there. He goes straight, and on, until he is told something else. Null: stay. */
  toward: Point | null;
  /** Where all this ends. Only with the map can he do something with it. */
  goal: Point;
  /** The trip it was said for. If that one ended in the water, it is old news. */
  trip: number;
}

/** What the walker tells main in every frame that he moves. */
export interface News {
  doing: Doing;
  at: Point;
  trip: number;
  /** The turns he took by himself in this trip, with the map. */
  turns: number;
  /** When, in the time that all the threads share. */
  time: number;
}

/** Units per second: the whole bridge fits in the time that main is busy. */
const SPEED = 240;
/** On the edge he still takes a couple of steps before he looks down. */
const STEPS_ON_AIR_MS = 110;
const AIR_MS = 480;
export const FALL_MS = 420;
const FLOAT_MS = 280;
const SWIM_SPEED = 430;
export const HOP_MS = 420;
/** The water is this much under the bridge. */
export const DROP = 34;
/** A slow frame is walked in pieces like these, or he would jump over a turn. */
const PIECE_MS = 10;

/** The worker on the bridge: where he is and what he does. Only time and what he is told move him. */
export class Walker {
  doing: Doing = 'stand';
  /** For how long he has been doing it. */
  sinceMs = 0;
  at: Point;
  /** Towards where he walks: a vector of length 1. */
  heading: Point = { x: 1, y: 0 };
  /** How much he has walked: his steps depend on it. */
  walked = 0;
  trip = 0;
  turns = 0;
  hasMap = false;
  /** He fell in the last trip: that is why he is angry. */
  fell = false;
  /** He got to land walking: that is why he is glad. */
  landed = false;
  private goal: Point | null = null;
  private toward: Point | null = null;
  /** Said for the next trip while he was in the water: he does it when he comes out. */
  private waiting: Order | null = null;
  /** The land he left, where he goes back to if he falls. */
  private home: Point;
  private route: Way = [];

  constructor(private readonly way: Way) {
    this.at = this.home = way[0];
  }

  hear(order: Order): void {
    const { toward, goal, trip } = order;
    const inWater = this.doing !== 'stand' && this.doing !== 'walk';
    if (inWater && trip === this.trip + 1) this.waiting = order;
    if (inWater || trip !== this.trip) return;
    this.goal = goal;
    const next = this.hasMap ? nextStop(this.way, this.at, goal) : toward;
    if (!next || distance(this.at, next) < 1) return this.become('stand');
    if (this.doing === 'stand') {
      this.turns = 0;
      this.fell = this.landed = false;
      this.become('walk');
    }
    this.face(next);
  }

  tick(ms: number): void {
    for (let left = ms; left > 0; left -= PIECE_MS) this.piece(Math.min(left, PIECE_MS));
  }

  private piece(ms: number): void {
    this.sinceMs += ms;
    switch (this.doing) {
      case 'walk':
        this.walk(ms);
        break;
      case 'air':
        if (this.sinceMs < STEPS_ON_AIR_MS) this.advance(ms);
        if (this.sinceMs >= AIR_MS) this.become('fall');
        break;
      case 'fall':
        if (this.sinceMs < FALL_MS) break;
        this.route = backTo(this.home, this.at, this.heading);
        this.at = this.route[0];
        this.become('swim');
        break;
      case 'swim': {
        const swum = (Math.max(0, this.sinceMs - FLOAT_MS) * SWIM_SPEED) / 1000;
        this.at = pointAt(this.route, swum);
        if (swum >= wayLength(this.route)) this.become('hop');
        break;
      }
      case 'hop': {
        const [from, t] = [this.route.at(-1)!, Math.min(1, this.sinceMs / HOP_MS)];
        this.at = pointAt([from, this.home], distance(from, this.home) * t);
        if (t < 1) break;
        this.at = this.home;
        this.trip++;
        this.lookAtTheBridge();
        this.become('stand');
        if (this.waiting) this.hear(this.waiting);
        this.waiting = null;
      }
    }
  }

  private walk(ms: number): void {
    if (this.hasMap && this.goal) {
      const next = nextStop(this.way, this.at, this.goal);
      if (next !== this.toward) {
        if (this.toward) this.turns++;
        this.face(next);
      }
    }
    const before = nearest(this.way, this.at).along;
    this.advance(ms);
    const { along } = nearest(this.way, this.at);
    const end = along <= 0 && along < before ? 0 : along >= wayLength(this.way) ? -1 : null;
    if (end !== null) {
      // Land: it is wide, and he stops by himself.
      this.landed = true;
      this.at = this.home = this.way.at(end)!;
      this.lookAtTheBridge();
      this.become('stand');
    } else if (this.hasMap && this.toward === this.goal && this.isAt(this.goal)) {
      this.become('stand');
    } else if (!hasFloor(this.way, this.at)) {
      this.fell = true;
      this.become('air');
    }
  }

  /** On the bridge: on land he only stops at its place. */
  private isAt(goal: Point | null): boolean {
    if (!goal || distance(this.at, goal) >= 3) return false;
    return [this.way[0], this.way.at(-1)!].every((land) => distance(goal, land) > 1);
  }

  private advance(ms: number): void {
    const step = (SPEED * ms) / 1000;
    this.walked += step;
    this.at = { x: this.at.x + this.heading.x * step, y: this.at.y + this.heading.y * step };
  }

  private face(next: Point): void {
    const far = distance(this.at, next);
    this.toward = next;
    if (far > 0) {
      this.heading = { x: (next.x - this.at.x) / far, y: (next.y - this.at.y) / far };
    }
  }

  private lookAtTheBridge(): void {
    this.heading = { x: this.at === this.way[0] ? 1 : -1, y: 0 };
  }

  private become(doing: Doing): void {
    if (doing === 'stand') this.toward = null;
    if (doing !== this.doing) this.sinceMs = 0;
    this.doing = doing;
  }
}

/**
 * How he swims back to the land he left: around the bridge, or under it. In front of it there is
 * room for his helmet, and behind it, it would not be seen.
 */
function backTo(home: Point, at: Point, heading: Point): Way {
  // Falling at the far side, the bridge hides everything but the helmet.
  const from = { x: at.x, y: heading.y < -0.5 ? 86 : Math.min(at.y + DROP, 282) };
  if (home.x < at.x) {
    return from.y > 200
      ? [from, { x: from.x - 8, y: 286 }, { x: 116, y: 286 }]
      : [from, { x: 204, y: 124 }, { x: 116, y: 176 }];
  }
  return from.x < 230 ? [from, { x: 210, y: 182 }, { x: 444, y: 182 }] : [from, { x: 444, y: 182 }];
}
