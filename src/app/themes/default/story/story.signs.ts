import type { IntroStepId } from './story.levels';

/**
 * What the rooms of the story say when they are asked. The "?" ties a sign of two or three words
 * to each thing in sight, and main tells the rest in his bubble. They are there only for whoever
 * asks for them. Pure logic: the screens draw it.
 */
export type ThingId =
  'main' | 'thread' | 'code' | 'tray' | 'turn' | 'door' | 'box' | 'rope' | 'page';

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

/** A box on the screen, in px. */
export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
/** A sign: where its middle would like to be, and its size. */
export interface Sign {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Air around a sign. */
const GAP = 6;
/** How far it looks for a place, in steps, and how many of those fit in the height of a sign. */
const REACH = 48;
const FINE = 8;
/** All of it over something that is better seen is as bad as being this many signs away. */
const RATHER = 5;
/** And over something that has to be seen, or over another sign, is worse than anything. */
const NEVER = 1000;

/** How much of a sign, with its air, is over those things: 1 is all of it. */
function covering({ x, y, w, h }: Sign, things: readonly Rect[]): number {
  let area = 0;
  for (const { left, top, right, bottom } of things) {
    const wide = Math.min(x + w / 2 + GAP, right) - Math.max(x - w / 2 - GAP, left);
    const high = Math.min(y + h / 2 + GAP, bottom) - Math.max(y - h / 2 - GAP, top);
    if (wide > 0 && high > 0) area += wide * high;
  }
  return area / (w * h);
}

/**
 * Where the signs end up so that all of them can be read and touched: inside the room, off each
 * other, off what has to stay in sight (`clear`) and, if it isn't far, off what is better seen
 * (`rather`). Each one goes to the nearest place that will do.
 */
export function spreadOut(
  signs: readonly Sign[],
  room: Rect,
  clear: readonly Rect[] = [],
  rather: readonly Rect[] = [],
): readonly Sign[] {
  const taken = [...clear];
  return signs.map((sign) => {
    const halfW = sign.w / 2 + GAP;
    const halfH = sign.h / 2 + GAP;
    const step = sign.h / FINE;
    let best = sign;
    let least = Infinity;
    for (let i = -REACH; i <= REACH; i++) {
      for (let j = -REACH; j <= REACH; j++) {
        const x = Math.max(room.left + halfW, Math.min(sign.x + i * step, room.right - halfW));
        const y = Math.max(room.top + halfH, Math.min(sign.y + j * step, room.bottom - halfH));
        const far = Math.hypot(x - sign.x, y - sign.y) / sign.h;
        if (far >= least) continue;
        const at = { ...sign, x, y };
        const cost = far + RATHER * covering(at, rather) + NEVER * covering(at, taken);
        if (cost < least) {
          least = cost;
          best = at;
        }
      }
    }
    taken.push({
      left: best.x - sign.w / 2,
      top: best.y - sign.h / 2,
      right: best.x + sign.w / 2,
      bottom: best.y + sign.h / 2,
    });
    return best;
  });
}
