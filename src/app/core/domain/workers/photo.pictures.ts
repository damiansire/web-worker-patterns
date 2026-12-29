/**
 * The photos of main that the heavy job fixes, drawn with a function: which color each point is. That
 * way main and a worker start from the very same photo, with nothing to download and nothing to send.
 */
type Rgb = readonly [number, number, number];

export const PICTURES = ['beach', 'snow', 'cake', 'camp'] as const;
export type Picture = (typeof PICTURES)[number];

/** Its rows can be cut in 4, in 25 and in 100 strips. */
export const PHOTO = { width: 480, height: 300 } as const;

const rgb = (hex: number): Rgb => [hex >> 16, (hex >> 8) & 255, hex & 255];
const INK = rgb(0x2a2622);
const WHITE = rgb(0xfffdf8);
const GOLD = rgb(0xf3c24f);
const RED = rgb(0xe2564a);
const PEACH = rgb(0xfcdcbd);
const PEACH_LIGHT = rgb(0xfdebd8);
const ORANGE = rgb(0xf3b47f);
const BLUSH = rgb(0xf6b59c);
const VIOLET = rgb(0xd9cbf4);
const VIOLET_LIGHT = rgb(0xebe2fa);
const PLUM = rgb(0xb9a3ea);
const LEAF = rgb(0xa9d99a);
const MOSS = rgb(0x6fb26c);
const SKY = rgb(0xaad6f0);
const SEA = rgb(0x549ecc);
const FOAM = rgb(0x9fd0e8);
const SAND = rgb(0xf6dfa8);
const ICE = rgb(0xd3e6f4);
const PINK = rgb(0xf0a0aa);
const WALL = rgb(0xfad6a0);
const WOOD = rgb(0xd6aa82);
const FIRE = rgb(0xf08238);
const LOG = rgb(0x9c6644);
const NIGHT = rgb(0x323868);
const HILL = rgb(0x4c528e);
const GRASS = rgb(0x46685c);
const COAL = rgb(0x262a50);
const MOON = rgb(0xfaecc4);

// ── Shapes: how far inside of each one a point is. Outside it is negative ──
/** An oval, seen from its center. */
const oval = (x: number, y: number, rx: number, ry: number) =>
  (1 - Math.sqrt((x * x) / (rx * rx) + (y * y) / (ry * ry))) * Math.min(rx, ry);

/** The same with its corners almost square: the lower half of a body that rests on the floor. */
function block(x: number, y: number, rx: number, ry: number): number {
  const a = (x * x) / (rx * rx);
  const b = (y * y) / (ry * ry);
  return (1 - Math.sqrt(Math.sqrt(a * a + b * b))) * Math.min(rx, ry);
}

/** A stick with round ends. */
function stick(x: number, y: number, x1: number, y1: number, x2: number, y2: number, r: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const along = ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy);
  const at = Math.min(1, Math.max(0, along));
  const ex = x - x1 - at * dx;
  const ey = y - y1 - at * dy;
  return r - Math.sqrt(ex * ex + ey * ey);
}

/** Flat color with a line of ink around it, like everything that is drawn in the game. */
const inked = (depth: number, color: Rgb, line = 3.6) => (depth > line ? color : INK);

// ── Who is on them, seen from their feet ──
function eye(x: number, y: number, r: number): Rgb | null {
  const depth = oval(x, y, r, r * 1.12);
  if (depth < 0) return null;
  if (oval(x - r * 0.24, y + r * 0.26, r * 0.2, r * 0.2) > 0) return WHITE;
  return oval(x - r * 0.06, y, r * 0.56, r * 0.6) > 0 ? INK : inked(depth, WHITE, 2.8);
}

/** Eyes, cheeks and smile, seen from between the eyes. */
function face(x: number, y: number, r: number): Rgb | null {
  const eyes = eye(x + r * 1.7, y - r * 0.1, r) ?? eye(x - r * 1.7, y, r * 1.22);
  if (eyes) return eyes;
  const cheek = x < 0 ? x + r * 2.7 : x - r * 3.3;
  if (oval(cheek, y - r * 1.9, r * 0.8, r * 0.46) > 0) return BLUSH;
  const smile = Math.min(oval(x, y - r * 1.4, r * 1.35, r * 1.3), (y - r * 1.5) * 1.2);
  return smile > 0 ? inked(smile, RED, 2.8) : null;
}

/** main, with an arm up. 250 tall with his crown on. */
function main(x: number, y: number): Rgb | null {
  if (x < -140 || x > 136 || y < -252 || y > 14) return null;
  const side = Math.abs(x - 8);
  if (y < -198 && side < 46) {
    const top = side < 20 ? side * 1.5 - 246 : (20 - side) * 0.84 - 216;
    const depth = Math.min((y - top) * 0.62, -198 - y, 45 - side - (y + 238) * 0.16);
    if (depth > 0) return oval(x - 8, y + 210, 6, 6) > 0 ? RED : inked(depth, GOLD, 3);
  }
  const hand = Math.max(oval(x + 122, y + 172, 15, 15), oval(x - 114, y + 50, 14, 14));
  if (hand > 0) return inked(hand, ORANGE, 3);
  const features = face(x - 8, y + 140, 17);
  if (features) return features;
  const body = y < -96 ? oval(x, y + 96, 100, 112) : block(x, y + 96, 100, 100);
  if (body > 0) {
    return oval(x - 8, y + 48, 54, 38) > 0 && body > 4 ? PEACH_LIGHT : inked(body, PEACH);
  }
  const arm = Math.max(
    stick(x, y, -80, -92, -120, -160, 11),
    stick(x, y, 88, -104, 118, -82, 11),
    stick(x, y, 118, -82, 114, -54, 11),
  );
  if (arm > 0) return inked(arm, PEACH, 3);
  const foot = Math.max(oval(x + 40, y, 30, 13), oval(x - 44, y, 30, 13));
  return foot > 0 ? inked(foot, ORANGE, 3) : null;
}

/** The worker, with an arm up too. 190 tall with his helmet on. */
function worker(x: number, y: number): Rgb | null {
  if (x < -90 || x > 104 || y < -192 || y > 12) return null;
  const brim = stick(x, y, -54, -132, 62, -132, 8);
  if (brim > 0) return inked(brim, MOSS, 2.8);
  const dome = y < -132 ? oval(x - 4, y + 132, 54, 56) : -1;
  if (dome > 0) return oval(x - 4, y + 160, 9, 9) > 0 ? GOLD : inked(dome, LEAF);
  const hand = Math.max(oval(x + 74, y + 28, 12, 12), oval(x - 88, y + 120, 12, 12));
  if (hand > 0) return inked(hand, PLUM, 2.8);
  const features = face(x - 8, y + 96, 13);
  if (features) return features;
  const body = y < -66 ? oval(x, y + 66, 68, 82) : block(x, y + 66, 68, 70);
  if (body > 0) {
    return oval(x - 8, y + 32, 36, 24) > 0 && body > 4 ? VIOLET_LIGHT : inked(body, VIOLET);
  }
  const arm = Math.max(stick(x, y, -56, -66, -72, -36, 8.5), stick(x, y, 58, -70, 86, -110, 8.5));
  if (arm > 0) return inked(arm, VIOLET, 2.8);
  const foot = Math.max(oval(x + 28, y, 22, 10), oval(x - 32, y, 22, 10));
  return foot > 0 ? inked(foot, PLUM, 2.8) : null;
}

// ── Where they were. What is nearer goes first ──
function beach(x: number, y: number): Rgb {
  const who = main(x - 336, y - 284);
  if (who) return who;
  const ball = oval(x - 196, y - 258, 26, 26);
  if (ball > 0) return inked(ball, Math.abs(x - 196) < 9 ? GOLD : y < 258 ? SEA : WHITE, 3);
  const parasol = y < 146 ? oval(x - 116, y - 146, 100, 104) : -1;
  if (parasol > 0) {
    // Its stripes open from the top.
    const stripe = Math.floor(Math.abs(x - 116) / (12 + (y - 42) * 0.18) + 0.5);
    return inked(parasol, stripe % 2 ? WHITE : RED);
  }
  if (stick(x, y, 116, 146, 116, 270, 5) > 0) return INK;
  if (y > 208 + 6 * Math.sin(x * 0.026)) return SAND;
  if (y > 134) {
    return y % 18 < 4 && Math.sin(x * 0.09 + Math.floor(y / 18) * 2.1) > 0.8 ? FOAM : SEA;
  }
  const sun = oval(x - 226, y - 50, 28, 28);
  return sun > 0 ? inked(sun, GOLD) : SKY;
}

/** Seen from its top, and with snow on it. */
function mountain(x: number, y: number, slope: number): Rgb | null {
  const depth = (y - Math.abs(x) * slope) * 0.8;
  if (depth < 0) return null;
  return inked(depth, y < 50 + 9 * Math.sin(x * 0.2) ? WHITE : ICE, 3);
}

/** The snowman, seen from the middle of his feet. */
function snowman(x: number, y: number): Rgb | null {
  const hat = Math.min(27 - Math.abs(x), y + 236, -188 - y);
  if (Math.max(hat, stick(x, y, -38, -192, 38, -192, 6)) > 0) return COAL;
  const carrot = stick(x, y, -2, -146, -34, -142, 7 + x * 0.12);
  if (carrot > 0) return inked(carrot, FIRE, 2);
  const eyes = oval(Math.abs(x + 2) - 13, y + 162, 5, 6);
  if (Math.max(eyes, oval(x, y + 80, 5, 5), oval(x, y + 52, 5, 5)) > 0) return INK;
  const round = Math.max(oval(x, y + 154, 44, 42), oval(x, y + 62, 66, 62));
  return round > 0 ? inked(round, WHITE) : null;
}

function snow(x: number, y: number): Rgb {
  const u = x - 146;
  const v = y - 284;
  // The scarf hangs a bit in the middle.
  const around = Math.min(11 - Math.abs(v + 78 + u * u * 0.0012), 99 - Math.abs(u));
  const scarf = Math.max(around, stick(u, v, 60, -76, 66, -34, 11));
  if (scarf > 0) return inked(scarf, Math.floor((u + 208) / 16) % 2 ? WHITE : RED, 3);
  const who = main(u, v) ?? snowman(x - 372, y - 288);
  if (who) return who;
  if (oval(((x + y * 0.3) % 58) - 20, (y % 46) - 20, 4.5, 4.5) > 0) return WHITE;
  if (y > 236 + 7 * Math.sin(x * 0.02 + 1)) return WHITE;
  return mountain(x - 262, y - 64, 0.74) ?? mountain(x - 24, y - 104, 0.7) ?? SKY;
}

const CANDLES = [-32, 0, 32];
const FLAGS = [RED, GOLD, SEA, MOSS];

function cake(x: number, y: number): Rgb {
  const u = x - 244;
  for (const at of CANDLES) {
    const flame = oval(u - at, y - 178, 7, 11);
    if (flame > 0) return inked(flame, GOLD, 2.2);
    const candle = Math.min(6 - Math.abs(u - at), y - 190, 214 - y);
    if (candle > 0) return inked(candle, Math.floor(y / 6) % 2 ? RED : WHITE, 2);
  }
  const upper = Math.min(58 - Math.abs(u), y - 210, 252 - y);
  if (upper > 0) return inked(upper, y < 227 + 6 * Math.sin(u * 0.17) ? WHITE : PINK, 3);
  const lower = Math.min(84 - Math.abs(u), y - 249, 291 - y);
  if (lower > 0) return inked(lower, y < 264 + 6 * Math.sin(u * 0.15) ? WHITE : PINK, 3);
  const who =
    main((x - 128) / 0.94, (y - 286) / 0.94) ?? worker((x - 378) / 1.04, (y - 286) / 1.04);
  if (who) return who;
  // Little flags, on a string that hangs a bit.
  const under = y - 26 - 20 * Math.sin((x / PHOTO.width) * Math.PI);
  if (Math.abs(under) < 1.8) return INK;
  const flag = Math.min((36 - under) * 0.5 - Math.abs((x % 53) - 26) * 0.86, under);
  if (flag > 0) return inked(flag, FLAGS[Math.floor(x / 53) % 4], 2.4);
  return y > 266 ? WOOD : WALL;
}

/** One by one, and not from a list: it is asked for every point of the sky. */
const isStar = (x: number, y: number) =>
  oval(x - 34, y - 34, 3.4, 3.4) > 0 ||
  oval(x - 196, y - 26, 2.6, 2.6) > 0 ||
  oval(x - 330, y - 28, 3.4, 3.4) > 0 ||
  oval(x - 372, y - 66, 2.6, 2.6) > 0 ||
  oval(x - 446, y - 36, 3.4, 3.4) > 0 ||
  oval(x - 312, y - 96, 2.6, 2.6) > 0 ||
  oval(x - 222, y - 104, 3, 3) > 0 ||
  oval(x - 470, y - 104, 2.6, 2.6) > 0;

function camp(x: number, y: number): Rgb {
  const who =
    main((x - 134) / 0.88, (y - 278) / 0.88) ?? worker((x - 388) / 0.98, (y - 278) / 0.98);
  if (who) return who;
  const lean = x - 266 + 5 * Math.sin(y * 0.12);
  const flame = y < 262 ? oval(lean, y - 230, 26, 44) : -1;
  if (flame > 0) return oval(lean, y - 242, 13, 24) > 0 ? GOLD : inked(flame, FIRE);
  const logs = Math.max(stick(x, y, 230, 274, 302, 258, 8), stick(x, y, 230, 258, 302, 274, 8));
  if (logs > 0) return inked(logs, LOG, 3);
  const tent = y < 250 ? (y - 116 - Math.abs(x - 258) * 1.15) * 0.65 : -1;
  if (tent > 0) return Math.abs(x - 258) < (y - 150) * 0.32 ? COAL : inked(tent, MOSS);
  if (y > 240 + 5 * Math.sin(x * 0.03)) return GRASS;
  if (y > 172 + Math.abs(x - 90) * 0.34 || y > 152 + Math.abs(x - 420) * 0.42) return HILL;
  if (oval(x - 258, y - 48, 31, 31) > 0 && oval(x - 273, y - 40, 29, 29) < 0) return MOON;
  return isStar(x, y) ? MOON : NIGHT;
}

const DRAWN: Readonly<Record<Picture, (x: number, y: number) => Rgb>> = { beach, snow, cake, camp };

/** What gives the color of that photo, when it was new, at a point: 0,0 is its corner. */
export const colorsOf = (picture: Picture): ((x: number, y: number) => Rgb) => DRAWN[picture];

/** One of those colors. */
export const colorAt = (picture: Picture, x: number, y: number): Rgb => DRAWN[picture](x, y);
