import type { IntroStepId, ScriptedScene } from './story.levels';

/**
 * What the rooms of the story say when they are asked. The "?" ties a sign of two or three words
 * to each thing in sight, and main tells the rest in his bubble. They are there only for whoever
 * asks for them. Pure logic: the screens draw it.
 */
export type ThingId =
  | 'main'
  | 'thread'
  | 'code'
  | 'tray'
  | 'turn'
  | 'door'
  | 'box'
  | 'rope'
  | 'page'
  | 'worker'
  | 'compositor'
  | 'job'
  | 'list'
  | 'window'
  | 'lamps'
  | 'limit'
  | 'bars';

export interface Thing {
  /** What it is, and not how it is called: its name is already written on it. */
  sign: string;
  /** What main tells about it. */
  tells: string;
}

export const THINGS: Readonly<Record<ThingId, Thing>> = {
  main: {
    sign: 'hilo principal',
    tells: 'Soy el hilo principal: hago todo, pero de a una cosa.',
  },
  thread: {
    sign: 'mi hilo',
    tells: 'Un hilo es como este ovillo: hace una cosa por vez.',
  },
  code: {
    sign: 'tu código',
    tells: 'El JavaScript de tu página. Lo leo línea por línea.',
  },
  tray: {
    sign: 'la fila',
    tells: 'Cada toque tuyo cae acá. Los tomo en orden, de a uno.',
  },
  turn: {
    sign: 'mi vuelta',
    tells: 'Tomo una, la hago y vuelvo a mirar. Es el event loop.',
  },
  door: {
    sign: 'otros hilos',
    tells: 'Atrás están los workers: otros hilos. Me ayudan con lo pesado.',
  },
  box: {
    sign: 'lo pesado',
    tells: 'Una foto para arreglar. Hasta que termino, no puedo atenderte.',
  },
  rope: {
    sign: 'suelta la caja',
    tells: 'Suelta la caja. Mientras la tengo, esta página no contesta.',
  },
  page: {
    sign: 'lo que ves',
    tells: 'Esta página la dibujo yo. Y tus toques, los atiendo yo.',
  },
  // In the levels: there the box can be anybody's, and part of the page moves without main.
  worker: {
    sign: 'otro hilo',
    tells: 'Un worker es otro hilo: mientras trabaja, yo sigo libre.',
  },
  compositor: {
    sign: 'el que mueve',
    tells: 'El compositor es otro hilo: mueve lo que ya está pintado.',
  },
  job: {
    sign: 'lo pesado',
    tells: 'Una foto para arreglar. Quien la tiene no hace otra cosa.',
  },
  list: {
    sign: 'no se corta',
    tells: 'Ordenar la lista es una sola llamada: no hay dónde parar.',
  },
  window: {
    sign: 'lo que ves',
    tells: 'Lo que se ve y se toca. Con hielo, no contesta.',
  },
  lamps: {
    sign: 'dos relojes',
    tells: 'Cada luz es un tic. Arriba, los míos; abajo, los suyos.',
  },
  limit: {
    sign: 'hasta acá',
    tells: 'La raya son 0,2\xa0s: hasta ahí, una página contesta bien.',
  },
  bars: {
    sign: 'lo que duró',
    tells: 'Qué hizo cada uno, segundo a segundo. Todo medido.',
  },
};

/** What main says until something is asked, and then about that. */
export const tells = (asked: ThingId | null): string =>
  asked ? THINGS[asked].tells : 'Tocá un cartel y te cuento.';

/** What there is to ask about at the home. */
export const HOME_THINGS: readonly ThingId[] = ['main', 'box', 'rope', 'page'];

/** And in each step of "Conocé a main". What is not in sight has no sign. */
export const INTRO_THINGS: Readonly<Record<IntroStepId, readonly ThingId[]>> = {
  hello: ['main', 'thread', 'door'],
  code: ['main', 'code', 'door'],
  tray: ['main', 'tray', 'page', 'door'],
  busy: ['main', 'box', 'tray', 'page', 'door'],
  recap: ['main', 'turn', 'tray', 'door'],
};

/**
 * And in a level, what is most its own first. Not all of it is in sight at once: the compositor, for
 * one, isn't named until he comes out.
 */
export const LEVEL_THINGS: Readonly<Record<ScriptedScene, readonly ThingId[]>> = {
  prologue: ['main', 'job', 'worker', 'door', 'window', 'bars'],
  counter: ['main', 'lamps', 'tray', 'worker', 'job', 'bars'],
  queue: ['main', 'tray', 'limit', 'job', 'list', 'worker', 'door', 'bars'],
  fan: ['main', 'compositor', 'job', 'window', 'worker', 'door', 'bars'],
};

/** More than these don't fit on a phone, and nobody reads them. */
const MOST = 5;

/** The ones that get a sign, of the ones in sight. With a worker in front, his door says nothing new. */
export function toSign(inSight: readonly ThingId[]): readonly ThingId[] {
  const needed = inSight.includes('worker') ? inSight.filter((id) => id !== 'door') : inSight;
  return needed.slice(0, MOST);
}

/** What wasn't there in the step before, as the "?" announces it. */
const NEW_IN: Readonly<Partial<Record<IntroStepId, { id: ThingId; name: string }>>> = {
  code: { id: 'code', name: 'tu código' },
  tray: { id: 'tray', name: 'la bandeja' },
  busy: { id: 'box', name: 'la caja' },
  recap: { id: 'turn', name: 'la vuelta' },
};

/** The new thing of a step, unless its sign was already seen. */
export function newIn(
  step: IntroStepId,
  seen: ReadonlySet<ThingId>,
): { id: ThingId; name: string } | null {
  const fresh = NEW_IN[step];
  return fresh && !seen.has(fresh.id) ? fresh : null;
}

/** A point and a box on the screen, in px. */
export interface Point {
  x: number;
  y: number;
}
export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
/** A sign: where its middle would like to be, its size, and where its string can be tied. */
export interface Sign extends Point {
  w: number;
  h: number;
  knots: readonly Point[];
}

/** Is that point under one of those things? */
export function isUnder({ x, y }: Point, things: readonly Rect[]): boolean {
  return things.some((r) => x > r.left && x < r.right && y > r.top && y < r.bottom);
}

/** Of the places where its string can be tied, the nearest. */
export function knotOf({ x, y, knots }: Sign): Point {
  const far = (knot: Point): number => Math.hypot(knot.x - x, knot.y - y);
  return knots.reduce((best, knot) => (far(knot) < far(best) ? knot : best));
}

/** How much of its string is seen, from the knot to the edge of the sign. */
function stringOf(sign: Sign): number {
  const knot = knotOf(sign);
  const wide = Math.abs(knot.x - sign.x) - sign.w / 2;
  const high = Math.abs(knot.y - sign.y) - sign.h / 2;
  return Math.hypot(Math.max(0, wide), Math.max(0, high));
}

/** Air around a sign. */
const GAP = 6;
/** How far it looks for a place, in steps, and how many of those fit in the height of a sign. */
const REACH = 48;
const FINE = 8;
/** Covering something that is better seen, or being all over it, is as bad as being this many signs away. */
const RATHER = 16;
/** And over something that has to be seen, or over another sign, is worse than anything. */
const NEVER = 10_000;
/** Two signs change places only if it saves this much. */
const WORTH = 1;

/** How much a sign, with its air, gets in the way of those things: 1 is all of it, or all of one. */
function covering({ x, y, w, h }: Sign, things: readonly Rect[]): number {
  let sum = 0;
  for (const { left, top, right, bottom } of things) {
    const wide = Math.min(x + w / 2 + GAP, right) - Math.max(x - w / 2 - GAP, left);
    const high = Math.min(y + h / 2 + GAP, bottom) - Math.max(y - h / 2 - GAP, top);
    if (wide <= 0 || high <= 0) continue;
    sum += (wide * high) / Math.min(w * h, (right - left) * (bottom - top));
  }
  return sum;
}

/** A sign in its place, and how bad that place is. */
interface Settled {
  at: Sign;
  cost: number;
}

const rectOf = ({ x, y, w, h }: Sign): Rect => ({
  left: x - w / 2,
  top: y - h / 2,
  right: x + w / 2,
  bottom: y + h / 2,
});

/**
 * Where the signs end up so that all of them can be read and touched: inside the room, off each
 * other, off what has to stay in sight (`clear`) and, if it isn't far, off what is better seen
 * (`rather`). Each one goes to the nearest place that will do, with a short string: the longer it
 * is, the harder to tell whose it is.
 */
export function spreadOut(
  signs: readonly Sign[],
  room: Rect,
  clear: readonly Rect[] = [],
  rather: readonly Rect[] = [],
): readonly Sign[] {
  /** The best place for a sign among the others: around where it would like to be, ring by ring. */
  const settle = (sign: Sign, others: readonly Settled[]): Settled => {
    const taken = [...clear, ...others.map(({ at }) => rectOf(at))];
    const halfW = sign.w / 2 + GAP;
    const halfH = sign.h / 2 + GAP;
    const step = sign.h / FINE;
    let best: Settled = { at: sign, cost: Infinity };
    for (let ring = 0; ring <= REACH && ring / FINE < best.cost; ring++) {
      for (let i = -ring; i <= ring; i++) {
        for (let j = -ring; j <= ring; j += Math.abs(i) === ring ? 1 : 2 * ring) {
          const x = Math.max(room.left + halfW, Math.min(sign.x + i * step, room.right - halfW));
          const y = Math.max(room.top + halfH, Math.min(sign.y + j * step, room.bottom - halfH));
          const at = { ...sign, x, y };
          const far = Math.hypot(x - sign.x, y - sign.y) / sign.h;
          const near = far + (stringOf(at) / sign.h) ** 2;
          if (near >= best.cost) continue;
          const cost = near + RATHER * covering(at, rather) + NEVER * covering(at, taken);
          if (cost < best.cost) best = { at, cost };
        }
      }
    }
    return best;
  };

  const placed: Settled[] = [];
  for (const sign of signs) placed.push(settle(sign, placed));
  // The first ones chose without knowing about the rest. Two of them may be quite better the other
  // way round, instead of each one with its string across the other.
  for (let i = 0; i < signs.length; i++) {
    for (let j = i + 1; j < signs.length; j++) {
      const others = placed.filter((_, k) => k !== i && k !== j);
      const second = settle(signs[j], others);
      const first = settle(signs[i], [...others, second]);
      if (first.cost + second.cost + WORTH < placed[i].cost + placed[j].cost) {
        placed[i] = first;
        placed[j] = second;
      }
    }
  }
  return placed.map(({ at }) => at);
}
