import { CONTENT, MAIN_AT } from './scene/scene.art';
import { FrameInsets } from './scene/scene';
import { times } from './story.taps';

/**
 * What main says at the home, what the rope does and how the room is framed. Pure logic: the
 * screen only draws it.
 */

/** Whoever opens the home. */
export interface Visitor {
  /** They played before. */
  started: boolean;
  /** They were already here since the page was opened: no need to welcome them again. */
  greeted: boolean;
  /** What comes next: its title and whether it was left half done. Null with everything done. */
  next: { title: string; half: boolean } | null;
  /** The four lessons that suffice are done, and nobody told them yet. */
  enough: boolean;
  /** The idea of the last thing they finished. */
  lastIdea: string | null;
}

/** What main says when the home opens, one line at a time. The last one stays. */
export function greeting(v: Visitor): readonly string[] {
  if (v.enough) {
    return [
      'Ya podés usar un worker en tu página.',
      'Si parás acá, está perfecto. El resto es extra.',
    ];
  }
  // The page has just said that it is because of him.
  if (!v.started) return ['¿Yo? Mientras nadie tire de\nesa soga, todo tranquilo.'];
  const hello = v.greeted ? '' : '¡Volviste! ';
  if (!v.next) return [`${hello}Ya terminaste todo. Yo, feliz: no tengo nada que hacer.`];
  const where = v.next.half ? 'Íbamos por' : 'Ahora viene';
  return [
    `${hello}${where} «${v.next.title}».`,
    ...(v.lastIdea ? [`Acordate: ${v.lastIdea}.`] : []),
  ];
}

/** A tug at the rope leaves the page stuck for this long; the hardest one, for `LONGEST_MS`. */
const TUG_MS = 1200;
const LONGEST_MS = 2400;
/** Held for this long, the box is as big as it gets. */
const FULL_TUG_MS = 1500;
/** A click takes about this: it is not holding. */
const CLICK_MS = 250;

export interface Tug {
  /** Size of the box, from 1 to 1.5. */
  size: number;
  /** How long the page stays stuck. */
  ms: number;
}

/** What falls after holding the rope for `heldMs`. The first time there is only one box. */
export function tugFor(heldMs: number, tugsBefore: number): Tug {
  const hard = tugsBefore ? Math.min(1, Math.max(0, (heldMs - CLICK_MS) / FULL_TUG_MS)) : 0;
  return { size: 1 + hard / 2, ms: TUG_MS + hard * (LONGEST_MS - TUG_MS) };
}

/** What main says once he is done with the box. `tugs` counts this one. */
export function afterTug(touches: number, tugs: number, { size }: Tug): readonly string[] {
  const lines = touches ? [`Tocaste ${times(touches)}. Recién ahora me entero.`] : [];
  if (tugs === 1) return [...lines, 'Bueno, sí: con algo tan pesado\nencima, no puedo atenderte.'];
  return [
    ...lines,
    size > 1.1
      ? 'Cuanto más pesada la caja,\nmás tardo en contestarte.'
      : 'Otra vez lo mismo. Si mantenés\nla soga, la caja crece.',
  ];
}

/** Where main goes in the stage, in px from its corner, and how big a unit of the drawing is. */
export interface Spot {
  k: number;
  x: number;
  /** His feet. */
  y: number;
}

/** How to frame the scene for main to stand right there. */
export function frameFor(w: number, h: number, { k, x, y }: Spot): FrameInsets {
  const top = (CONTENT.y - (MAIN_AT.y - y / k)) * k;
  const wallLeft = CONTENT.x - (MAIN_AT.x - x / k);
  return {
    top,
    bottom: h - CONTENT.h * k - top,
    wallLeft,
    wallRight: w / k - CONTENT.w - wallLeft,
  };
}

/** Main and the box over him, from the ceiling to a bit of floor, in units of the drawing. */
const TALL_UNITS = 690;
/** From main to the far side of the rope and its sign. */
const ROPE_UNITS = 262;
/** Upright, what has to fit across. */
const WIDE_UNITS = 440;

/**
 * Where main stands at the home. Lying down, the page and what he says go on his left. Upright,
 * the page goes above him and what he says below: `above` and `below` are the room they take.
 */
export function homeSpot(w: number, h: number, above: number, below: number): Spot {
  if (w > h) {
    const k = h / TALL_UNITS;
    return { k, x: Math.min(w * 0.62, w - ROPE_UNITS * k), y: h - 70 * k };
  }
  const k = Math.min(w / WIDE_UNITS, (h - above - below) / 524);
  return { k, x: Math.min(w * 0.44, w - ROPE_UNITS * k), y: h - below - 30 * k };
}
