import type { FrameInsets, Scene } from '../scene/scene';

/**
 * How a screen with a scene is laid out (the styles are in `level-layout.scss`). With room, the
 * talk and "tu página" go inside the stage, around main; in a narrow or tall window they go one
 * below the other, with the buttons at the bottom. Pure logic, plus the only thing that joins the
 * drawing and the HTML over it: three CSS variables.
 */
export type View = 'wide' | 'tall';

/**
 * Under this, the bubble and the window don't fit at the sides of main with letters to read. A
 * small phone lying down gets just here: it has no height for one thing below the other.
 */
const MIN_WIDE = 600;

export function viewFor(stageWidth: number, windowHeight: number): View {
  return stageWidth < MIN_WIDE || stageWidth < windowHeight * 1.02 ? 'tall' : 'wide';
}

/** Air around what has to be seen of the scene, in px. */
export const INSETS: Readonly<Record<View, FrameInsets>> = {
  wide: { top: 12, bottom: 10 },
  tall: { top: 6, bottom: 6 },
};

/**
 * Where the code and the help go: beside the scene if both fit; if not, over its right side,
 * where nothing happens once the play is over; one below the other in a tall window.
 */
export type SidePlace = 'beside' | 'over' | 'below';

/** As in `story-stage.component.scss`: `clamp(340px, 29%, 760px)`. */
const sideWidth = (width: number) => Math.min(760, Math.max(340, width * 0.29));

export function sidePlaceFor(width: number, windowHeight: number): SidePlace {
  if (viewFor(width, windowHeight) === 'tall') return 'below';
  return viewFor(width - sideWidth(width), windowHeight) === 'wide' ? 'beside' : 'over';
}

/**
 * Tells the styles where the drawing is: `--x0` and `--y0` are where its origin falls inside
 * the stage, and `--u` is how much one of its units measures.
 */
export function placeOver(scene: Scene, set: HTMLElement): void {
  const origin = scene.toScreen(0, 0);
  const unit = (scene.toScreen(1000, 0).x - origin.x) / 1000;
  set.style.setProperty('--x0', `${origin.x.toFixed(1)}px`);
  set.style.setProperty('--y0', `${origin.y.toFixed(1)}px`);
  set.style.setProperty('--u', `${unit.toFixed(4)}px`);
}
