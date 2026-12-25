import type { FrameInsets } from '../scene/scene';
import { MAIN_AT, WORKER_AT } from '../scene/scene.art';
import type { View } from '../level/level.layout';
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
  /** Where boxes go in to get to the worker. */
  tube: Spot;
  scissors: Spot;
  trash: Spot;
  /** What the scissors leave, one piece on top of the other. */
  pile: Spot;
}

const PLANS: Readonly<Record<View, Plan>> = {
  wide: {
    content: { x: -92, y: 14, w: 1284, h: 550 },
    wall: 866,
    thick: 24,
    worker: 1042,
    hang: { x: 722, y: 300 },
    tube: { x: 850, y: 330 },
    scissors: { x: 692, y: 520 },
    trash: { x: 806, y: 520 },
    pile: { x: 604, y: 552 },
  },
  tall: {
    content: { x: 350, y: 78, w: 522, h: 620 },
    wall: 676,
    thick: 14,
    worker: 781,
    hang: { x: 588, y: 216 },
    tube: { x: 664, y: 336 },
    scissors: { x: 498, y: 672 },
    trash: { x: 612, y: 672 },
    pile: { x: 392, y: 672 },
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
}

/** What is left over goes mostly above: the floor is where things happen. */
const ABOVE = 0.62;

export function layoutFor(view: View, width: number, height: number): Layout {
  const plan = PLANS[view];
  const { content } = plan;
  const k = Math.min(width / content.w, height / content.h);
  const x0 = (width - content.w * k) / 2 - content.x * k;
  const y0 = (height - content.h * k) * ABOVE - content.y * k;
  return { ...plan, view, k, x0, y0, top: -y0 / k };
}

export const HANDS: Spot = { x: MAIN_AT.x, y: MAIN_AT.y - 58 };
/** Over his crown: from here it falls on him. */
export const OVER_MAIN: Spot = { x: MAIN_AT.x, y: MAIN_AT.y - 286 };

/** The ground each place takes: letting go of a box there gives it to them. */
export function placeAt({ tube, scissors, trash }: Layout, { x, y }: Spot): Place | null {
  const near = (at: Spot) => Math.abs(x - at.x) < 58 && y > at.y - 150 && y < at.y + 40;
  if (near(scissors)) return 'scissors';
  if (near(trash)) return 'trash';
  if (x > tube.x - 34) return 'worker';
  if (Math.abs(x - MAIN_AT.x) < 128 && y > MAIN_AT.y - 268 && y < MAIN_AT.y + 70) return 'main';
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
