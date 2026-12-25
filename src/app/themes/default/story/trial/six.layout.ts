import type { FrameInsets } from '../scene/scene';
import { MAIN_AT, WORKER_AT } from '../scene/scene.art';
import { type View, viewFor } from '../level/level.layout';
import { frameFor } from '../story.home';
import type { Place } from './six.deal';

/**
 * Where everything goes in "Seis cajas". Two rooms with a wall between them: main's and the
 * worker's, each one a scene of its own, drawn at the same size and on the same floor. All the
 * rest is placed in units of main's room, so it grows with it. Pure logic.
 */
export interface Spot {
  x: number;
  y: number;
}

interface Plan {
  /** What has to be in sight. */
  content: { x: number; y: number; w: number; h: number };
  /** The left side of the wall, and how thick it is. */
  wall: number;
  thick: number;
  worker: number;
  /** The foot of the box that waits for you. */
  hang: Spot;
  /** The mouth of the tube: boxes go in there to get to the worker. */
  tube: Spot;
  scissors: Spot;
  trash: Spot;
  /** What the scissors leave, one piece on top of the other. */
  pile: Spot;
}

const PLANS: Readonly<Record<View, Plan>> = {
  wide: {
    content: { x: -92, y: 4, w: 1284, h: 560 },
    wall: 866,
    thick: 24,
    worker: 1042,
    hang: { x: 708, y: 252 },
    tube: { x: 806, y: 350 },
    scissors: { x: 692, y: 520 },
    trash: { x: 806, y: 520 },
    pile: { x: 588, y: 552 },
  },
  tall: {
    content: { x: 350, y: 72, w: 522, h: 646 },
    wall: 676,
    thick: 14,
    worker: 781,
    hang: { x: 588, y: 230 },
    tube: { x: 630, y: 338 },
    scissors: { x: 482, y: 682 },
    trash: { x: 612, y: 682 },
    pile: { x: 402, y: 682 },
  },
};

export interface Layout extends Plan {
  view: View;
  /** What a unit measures, and where the origin is, in px of the stage. */
  k: number;
  x0: number;
  y0: number;
  /** The first unit in sight, from above. */
  top: number;
  /** The names of the two tools don't fit. */
  small: boolean;
  /** There is nothing over their heads: what they say goes somewhere else. */
  flat: boolean;
}

/** Under this height, one thing below the other never fits. */
const LOW_PX = 400;

export function sixViewFor(width: number, height: number): View {
  return width > height && height < LOW_PX ? 'wide' : viewFor(width, height);
}

/** What the names of the scissors and of the bin need, side by side, in px. */
const NAMES_PX = 80;
/** What a bubble needs over the crown of main, in px. */
const BUBBLE_PX = 150;
const CROWN_Y = MAIN_AT.y - 260;
/** What is left over goes mostly above: the floor is where things happen. */
const ABOVE = 0.62;

export function layoutFor(view: View, width: number, height: number): Layout {
  const plan = PLANS[view];
  const { content } = plan;
  const k = Math.min(width / content.w, height / content.h);
  const x0 = (width - content.w * k) / 2 - content.x * k;
  const y0 = (height - content.h * k) * ABOVE - content.y * k;
  const top = -y0 / k;
  const flat = view === 'wide' && (CROWN_Y - top) * k < BUBBLE_PX;
  return {
    ...plan,
    view,
    k,
    x0,
    y0,
    top,
    small: (plan.trash.x - plan.scissors.x) * k < NAMES_PX,
    flat,
  };
}

export const HANDS: Spot = { x: MAIN_AT.x, y: MAIN_AT.y - 58 };
/** Over his crown: from here it falls on him. */
export const OVER_MAIN: Spot = { x: MAIN_AT.x, y: MAIN_AT.y - 286 };

/** The ground each place takes: letting go of a box there gives it to them. */
export function placeAt({ tube, scissors, trash }: Layout, { x, y }: Spot): Place | null {
  const near = (at: Spot, tall: number) =>
    Math.abs(x - at.x) < 60 && y > at.y - tall && y < at.y + 40;
  if (near(scissors, 164)) return 'scissors';
  if (near(trash, 112)) return 'trash';
  if (x > tube.x - 24) return 'worker';
  if (Math.abs(x - MAIN_AT.x) < 112 && y > MAIN_AT.y - 268 && y < MAIN_AT.y + 70) return 'main';
  return null;
}

/** How to frame the two scenes so that both stand where the plan says. In px of the stage. */
export function roomsOf(layout: Layout, width: number, height: number) {
  const { k, x0, y0, wall, thick, worker } = layout;
  const y = y0 + MAIN_AT.y * k;
  const wallAt = x0 + wall * k;
  const otherAt = wallAt + thick * k;
  // The frame is said from where main would be: the worker is always as far from him.
  const mainFromWorker = MAIN_AT.x - WORKER_AT.x;
  const main: FrameInsets = frameFor(wallAt, height, { k, x: x0 + MAIN_AT.x * k, y });
  const other: FrameInsets = frameFor(width - otherAt, height, {
    k,
    x: x0 + worker * k - otherAt + mainFromWorker * k,
    y,
  });
  return { wallAt, otherAt, main, other };
}
