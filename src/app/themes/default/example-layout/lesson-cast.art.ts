import { SCENE_SVG } from '../story/scene/scene.art';
import { heapOf } from '../story/story.heap';

export type Actor = 'main' | 'worker';

/**
 * Main and the worker of the levels, for the edge of a lesson: the very same drawing
 * (`scene.art.ts`), taken apart instead of drawn again, so what changes there changes here.
 * What a lesson adds: main's legs, hanging from the edge; the box each one holds while it
 * works; the brush of a painter; the crossed arms of whoever has nothing to do; a drop of sweat,
 * an open mouth and the face of a worker that failed. The poses are CSS
 * (`lesson-cast.component.scss`).
 */
const LEGS = `
  <g class="e-legs">
    <path class="jh-arm-ink" d="M-38 0V26M44 0V26"/>
    <path class="jh-arm jh-arm-main" d="M-38 0V26M44 0V26"/>
    <ellipse class="jh-main-dark" cx="-40" cy="32" rx="28" ry="12"/>
    <ellipse class="jh-main-dark" cx="46" cy="32" rx="28" ry="12"/>
  </g>`;
/** In the left hand of a worker, which hangs: that is why it points down. */
const BRUSH = `
  <g class="e-brush" transform="translate(-16 48) rotate(8)">
    <rect class="e-handle" x="-5" y="-15" width="10" height="42" rx="5"/>
    <path class="e-bristles" d="M-11 27H11L14 47Q0 63 -14 47Z"/>
  </g>`;
/** Under its number, which has to be read. */
const CROSSED = `
  <g class="e-crossed">
    <path class="jh-arm-ink jh-arm-ink-worker" d="M58 -72C78 -52 70 -26 40 -20L-8 -16"/>
    <path class="jh-arm jh-arm-worker" d="M58 -72C78 -52 70 -26 40 -20L-8 -16"/>
    <path class="jh-arm-ink jh-arm-ink-worker" d="M-54 -72C-74 -52 -66 -24 -38 -18L30 -22"/>
    <path class="jh-arm jh-arm-worker" d="M-54 -72C-74 -52 -66 -24 -38 -18L30 -22"/>
    <circle class="jh-worker-dark" cx="36" cy="-22" r="10"/>
  </g>`;
const EXTRAS: Record<Actor, { face: string; box: string }> = {
  main: {
    face: `
      <g class="e-mouth-open">
        <path d="M-10 25Q6 30 23 25Q23 47 6 48Q-10 47 -10 25Z"/>
        <path class="e-tongue" d="M-3 42Q6 35 16 42Q12 47 6 47Q0 47 -3 42Z"/>
      </g>
      <path class="e-sweat" d="M70 -44C79 -31 83 -25 83 -18A8.5 8.5 0 0 1 66 -18C66 -25 67 -33 70 -44Z"/>`,
    box: 'translate(4 -2) scale(0.8)',
  },
  worker: {
    face: `
      <g class="e-mouth-open">
        <path d="M-7 18Q6 22 19 18Q19 34 6 35Q-7 34 -7 18Z"/>
        <path class="e-tongue" d="M-1 31Q6 26 13 31Q10 34 6 34Q2 34 -1 31Z"/>
      </g>
      <path class="e-flat" d="M-3 23L15 21"/>
      <path class="e-sweat" d="M46 -16C53 -6 56 -1 56 4A7 7 0 0 1 42 4C42 -2 43 -8 46 -16Z"/>
      <path class="e-ouch" d="M-28 -7L-12 8M-12 -7L-28 8M12 -9L29 9M29 -9L12 9M-8 25Q-3 18 2 24T12 24T20 23"/>`,
    box: 'translate(2 0) scale(0.66)',
  },
};

/** The heavy job, as the levels draw it: a black box that shows on top what it carries. */
const tile = (n: number, x: number) => `
  <rect class="e-tile" x="${x - 16}" y="-103" width="32" height="29" rx="5"/>
  <text class="e-tile-text" x="${x}" y="-81" text-anchor="middle">${n}</text>`;
const BOX = `
  <rect class="jh-block-side" x="-74" y="-112" width="148" height="112" rx="12"/>
  <rect class="jh-block-face" x="-74" y="-112" width="148" height="104" rx="12"/>
  <rect class="jh-strap" x="-74" y="-26" width="148" height="9"/>
  <g class="e-box-primes">
    ${tile(2, -38)}${tile(3, 0)}${tile(5, 38)}
    <text class="e-box-words" x="0" y="-54" text-anchor="middle">contar</text>
    <text class="e-box-words" x="0" y="-32" text-anchor="middle">primos</text>
  </g>
  <text class="e-box-words e-box-what" x="0" y="-78" text-anchor="middle">buscar</text>
  <text class="e-box-words e-box-search" x="0" y="-44" text-anchor="middle"></text>`;

/**
 * A job in a carton, in a square of 64: closed, or open with what it had inside, which is how much
 * work it is: a feather or an iron weight. Or why it goes wrong: a sheet torn in half, or an arrow
 * that goes round and round. How it looks is up to its classes (`LessonCarton`).
 */
export const CARTON = `
  <g class="e-ct-shut">
    <path class="e-ct-lid" d="M5 22L12 10H52L59 22Z"/>
    <rect class="e-ct-face" x="5" y="22" width="54" height="40" rx="3"/>
    <path class="e-ct-tape" d="M26 10H38L40 22V32H24V22Z"/>
    <text class="e-ct-ask" x="32" y="57" text-anchor="middle">?</text>
  </g>
  <g class="e-ct-open">
    <path class="e-ct-in" d="M7 34L13 26H51L57 34Z"/>
    <g class="e-ct-iron">
      <path class="e-ct-ring" d="M26 15V10A6 6 0 0 1 38 10V15"/>
      <path class="e-ct-weight" d="M17 40L23 14H41L47 40Z"/>
      <path class="e-ct-glint" d="M27 19L24.5 30"/>
    </g>
    <g class="e-ct-feather">
      <path class="e-ct-vane" d="M27 39C15 25 26 7 49 2C53 17 46 33 31 38Z"/>
      <path class="e-ct-quill" d="M25 44C28 30 35 17 46 6M33 21L31 14M37 26L44 25M30 29L25 23"/>
    </g>
    <g class="e-ct-paper">
      <path class="e-ct-vane" d="M43 40L45 31L40 26L46 20L42 14L46 8L56 11L51 40Z"/>
      <path class="e-ct-vane" d="M16 40L14 6H35L31 12L36 18L30 24L36 30L32 40Z"/>
      <path class="e-ct-quill" d="M20 13H26M20 20H29M21 27H26"/>
    </g>
    <path class="e-ct-loop" d="M43.3 12.5A13 13 0 1 0 45 19M45.5 4V13.5H36"/>
    <rect class="e-ct-face" x="7" y="34" width="50" height="28" rx="3"/>
    <path class="e-ct-flap" d="M7 34L0 25L10 20L17 29ZM57 34L64 25L54 20L47 29Z"/>
    <path class="e-ct-check" d="M22 47L29 54L43 41"/>
  </g>`;

/** Loose things on his lap, under his name, for main to copy one by one. */
const HANDFUL = heapOf(34, 52, 30, 0.95)
  .map(({ shape, color, at }) => `<path d="${shape}" fill="${color}" transform="${at}"/>`)
  .join('');

const SVG = 'http://www.w3.org/2000/svg';
const parse = (markup: string): Element =>
  new DOMParser().parseFromString(markup.trim(), 'image/svg+xml').documentElement;

const cache = new Map<Actor, string>();

/** The drawing of an actor, to go inside an `<svg>`: its origin is the edge it is on. */
export function actorDrawing(actor: Actor): string {
  const drawing = cache.get(actor) ?? takeActor(actor);
  cache.set(actor, drawing);
  return drawing;
}

function takeActor(actor: Actor): string {
  const scene = parse(SCENE_SVG);
  const piece = (selector: string): Element => {
    const found = scene.querySelector(selector);
    if (!found) throw new Error(`The drawing of the levels no longer has ${selector}`);
    return found;
  };
  /** Each arm hangs from the group that puts it at the shoulder. */
  const arm = (side: 'l' | 'r') => piece(`.jh-${actor}-arm-${side}`).parentElement!;

  const all = piece(`.jh-${actor}-all`);
  // These are the scene's: it turns them on and off by code.
  all.querySelectorAll('.jh-frost, .jh-stars, .jh-held').forEach((el) => el.remove());

  const face = parse(`<svg xmlns="${SVG}">${EXTRAS[actor].face}</svg>`);
  piece(`.jh-${actor}-head .jh-mouth`).after(...face.children);

  const box = parse(
    `<svg xmlns="${SVG}">
      <g class="e-box">
        <g class="e-box-job" transform="${EXTRAS[actor].box}">${BOX}</g>
        <g class="e-carton is-open" transform="translate(-38 -76) scale(1.25)">${CARTON}</g>
        <g class="e-handful" transform="translate(4 -12)">${HANDFUL}</g>
      </g>
    </svg>`,
  ).firstElementChild!;
  // In front of the body and between the arms.
  piece(`.jh-${actor}-body`).after(box, arm('l'), arm('r'));

  if (actor === 'worker') {
    const [brush, crossed] = parse(`<svg xmlns="${SVG}">${BRUSH}${CROSSED}</svg>`).children;
    all.querySelector('.jh-worker-arm-l circle')!.before(brush);
    box.after(crossed);
  }
  if (actor === 'main') {
    // Sitting, not standing: instead of his feet on the floor, his legs hang.
    all.querySelectorAll(':scope > .jh-main-dark').forEach((el) => el.remove());
    all.append(...parse(`<svg xmlns="${SVG}">${LEGS}</svg>`).children);
  }
  return all.innerHTML;
}
