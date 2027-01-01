/**
 * Física pura de la escena de la historia. Sin DOM ni GSAP: se
 * testea sola. Los resortes dan el toque elástico (un toque suma velocidad, no
 * fija una pose); el pseudoazar con semilla hace que el detalle generado salga
 * igual en cada carga; the rest is the way of a ball: from your finger to his hands, and around.
 */

/** Un resorte amortiguado: posición, velocidad, objetivo, rigidez y amortiguación. */
export interface Spring {
  x: number;
  v: number;
  t: number;
  k: number;
  d: number;
}

export const spring = (x = 0, k = 180, d = 16): Spring => ({ x, v: 0, t: x, k, d });

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** Paso máximo: después de un congelamiento real el delta es enorme y explotaría. */
export const MAX_STEP = 0.034;

/** Avanza los resortes `dt` segundos (dos medios pasos semi-implícitos). */
export function stepSprings(springs: readonly Spring[], dt: number): void {
  const h = clamp(dt, 0, MAX_STEP) / 2;
  for (let n = 0; n < 2; n++) {
    for (const s of springs) {
      s.v += (-(s.x - s.t) * s.k - s.v * s.d) * h;
      s.x += s.v * h;
    }
  }
}

/** Pseudoazar con semilla en [0, 1): mismo `k`, mismo valor. */
export function seeded(k: number): number {
  const x = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export interface Point {
  x: number;
  y: number;
}

// ── The balls. Everything is measured from the middle point between main's hands ──
/** From there to each hand. */
export const HAND_X = 95;
/** How high they go: over the crown, and under a box that hangs. */
const HEIGHT = 190;
/** The part of a turn that a ball is in the air. The rest, it goes from one hand to the other. */
export const AIR = 0.75;
/** Balls he can have at once, evenly spread along the turn: two of them never touch. */
export const SLOTS = 9;

/**
 * Where a ball is at a `phase` of its turn: from the right hand, over his head, to the left one.
 * It goes back `behind` him, so that nothing passes over his face or over the sign with his name.
 */
export function jugglePoint(phase: number): Point & { behind: boolean } {
  const p = phase - Math.floor(phase);
  if (p < AIR) {
    const angle = (p / AIR) * Math.PI;
    return { x: Math.cos(angle) * HAND_X, y: -Math.sin(angle) * HEIGHT, behind: false };
  }
  return { x: HAND_X * ((2 * (p - AIR)) / (1 - AIR) - 1), y: 0, behind: true };
}

/**
 * The free place whose turn is closest to `phase` when everybody has gone `turn` turns: a ball that
 * gets to a hand then just goes on from there. With all of them taken, -1.
 */
export function slotFor(taken: ReadonlySet<number>, turn: number, phase: number): number {
  let best = -1;
  let closest = Infinity;
  for (let slot = 0; slot < SLOTS; slot++) {
    const off = turn + slot / SLOTS - phase;
    const away = Math.abs(off - Math.round(off));
    if (taken.has(slot) || away >= closest) continue;
    best = slot;
    closest = away;
  }
  return best;
}

/** The sign with his name, plus half a ball: with the middle of a ball in here, it is covered. */
const SIGN = { x: 8, w: 62, h: 34 };
/** A ball that comes from closer than this would cut its corner on the way to the hand. */
const ROOM = 44;

export const onTheSign = ({ x, y }: Point): boolean =>
  Math.abs(x - SIGN.x) < SIGN.w && Math.abs(y) < SIGN.h;

/** Both of his eyes, plus half a ball. */
const EYES = { x: 13, y: -80, w: 62, h: 32 };

export const onHisEyes = ({ x, y }: Point): boolean =>
  Math.abs(x - EYES.x) < EYES.w && Math.abs(y - EYES.y) < EYES.h;

/** The hand that catches what comes from there: the one on that side, so nothing crosses him. */
export const handFor = (from: Point): number => (from.x < SIGN.x ? -HAND_X : HAND_X);

/** The nearest spot from where a ball neither covers the sign nor has to pass over it. */
export function offTheSign({ x, y }: Point): Point {
  const near = Math.abs(x - SIGN.x) < SIGN.w && Math.abs(y) < ROOM;
  return { x, y: near ? (y < 0 ? -ROOM : ROOM) : y };
}

/** The way of a ball to his hand: first out, as high as it was, and then to the hand. */
export function flight(from: Point, to: Point, p: number): Point {
  const q = 1 - p;
  return {
    x: q * q * from.x + 2 * q * p * handFor(from) + p * p * to.x,
    y: q * (1 + p) * from.y + p * p * to.y,
  };
}

/**
 * Where to draw some touches so that every one can be read: each one where it was made, or as
 * near as it fits. The ones on the same spot stay around it, and none on the sign with his name
 * nor on his eyes: he is talking to you.
 */
export function spread(spots: readonly Point[], gap: number): Point[] {
  const placed: Point[] = [];
  for (const spot of spots.map(offTheSign)) {
    let at = spot;
    const taken = () =>
      onTheSign(at) ||
      onHisEyes(at) ||
      placed.some((p) => Math.hypot(p.x - at.x, p.y - at.y) < gap);
    for (let i = 1; taken(); i++) {
      const far = (gap / 4) * Math.sqrt(i);
      at = { x: spot.x + Math.cos(i * 2.4) * far, y: spot.y + Math.sin(i * 2.4) * far };
    }
    placed.push(at);
  }
  return placed;
}

/** What a frame has to be from the last one that was drawn: at 60, 90 or 100 a second, it always is. */
export const BETWEEN_FRAMES_MS = 9.5;

/** Exact timeline timestamp when available, otherwise falls back so a paused or null timeline never freezes drawing. */
export function frameTime(raw: CSSNumberish | null | undefined, fallback: number): number {
  const n = typeof raw === 'number' ? raw : raw == null ? NaN : Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

/** Decides whether a frame at `atMs` should draw, keeping at least `minGapMs` between drawn frames. */
export function createFrameGate(minGapMs = BETWEEN_FRAMES_MS): (atMs: number) => boolean {
  let drawnAt = -Infinity;
  return (atMs: number) => {
    if (atMs - drawnAt < minGapMs) return false;
    drawnAt = atMs;
    return true;
  };
}
