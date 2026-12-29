import { boxSize, Box, drawBox } from '../scene/scene.box';
import { svgEl } from '../scene/scene.svg';
import type { Picture } from '../../../../core/domain/workers/chores.worker.logic';
import { Job, TRAITS } from './six.deal';
import { BOX_WORDS } from './six.words';

/**
 * The drawings of "Seis cajas": what each box has painted on it, and the things of the room that
 * the scene doesn't have. Everything is in units of the scene.
 */

/** The three photos, 80 x 50. The same ones that `colorAt` paints, so that they are recognized. */
const PICTURES: Readonly<Record<Picture, string>> = {
  hills: `
    <path fill="#bcdcf5" d="M0 0H80V50H0Z"/><circle fill="#f3c24f" cx="63" cy="12" r="5.6"/>
    <path fill="#86c27a" d="M0 41L25 18L46 37L51 25L80 48V50H0Z"/>
    <path fill="#4f9b57" d="M0 39Q20 44 40 41T80 38V50H0Z"/>`,
  sea: `
    <path fill="#f9cfa6" d="M0 0H80V32H0Z"/><path fill="#e8833a" d="M52.5 32A9.5 9.5 0 1 1 71.5 32Z"/>
    <path fill="#6b9fd0" d="M0 32H80V50H0Z"/><path fill="#8cb7de" d="M8 42H20M34 45H50M60 40H74" stroke="#8cb7de" stroke-width="2"/>
    <path fill="#e5534b" d="M31 6V27.5H44Z"/><path fill="#fffdf8" d="M29 11V27.5H18Z"/>
    <path fill="#b05c34" d="M16.500 29H43.500L37 34H23Z"/>`,
  night: `
    <path fill="#2f3560" d="M0 0H80V50H0Z"/>
    <path fill="#f6e6c9" d="M21 7A7 7 0 1 0 27.500 17A6.500 6.500 0 0 1 21 7Z"/>
    <path fill="#f6e6c9" d="M41 8L42 10.500L44.500 11L42 12L41 14.500L40 12L37.500 11L40 10.500Z"/><circle fill="#f6e6c9" cx="56" cy="15" r="1.2"/><circle fill="#f6e6c9" cx="68" cy="7" r="1.4"/>
    <path fill="#4b4f86" d="M0 44L20 31L34 41L52.500 26L80 46V50H0Z"/><path fill="#2a2d52" d="M0 43Q22 40 44 43T80 42V50H0Z"/>`,
};

const STAR =
  'M0 -6L1.700 -1.900L6 -1.700L2.700 1L3.800 5.400L0 3L-3.800 5.400L-2.700 1L-6 -1.700L-1.700 -1.900Z';

/** The box a job comes in: the longer it takes, the bigger. */
export const boxOf = ({ kind }: Pick<Job, 'kind'>): Box =>
  TRAITS[kind].heavy ? { words: [], size: 1.28 } : { words: [], small: true, size: 1.24 };

export const sizeOf = (job: Pick<Job, 'kind'>) => boxSize(boxOf(job));

const framed = (picture: Picture, x: number, y: number, scale: number) => `
  <g transform="translate(${x} ${y}) scale(${scale})">
    <rect class="six-paper" x="-4" y="-4" width="88" height="58" rx="4"/>${PICTURES[picture]}
  </g>`;

const tile = (text: string, x: number, y: number, w = 27, h = 25) => `
  <rect class="six-paper" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="4"/>
  <text class="six-letter" x="${x}" y="${y + 6.5}" text-anchor="middle">${text}</text>`;

const windowOf = (x: number, y: number, w: number, h: number, inside: string, fill: string) => `
  <rect class="six-paper" x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/>
  <path fill="${fill}" d="M${x + 1.5} ${y + 11}h${w - 3}v${h - 16}q0 3.500 -3.500 3.500h-${w - 10}q-3.500 0 -3.500 -3.500Z"/>
  <path class="six-thin" d="M${x} ${y + 11}h${w}"/>
  <circle fill="#e5534b" cx="${x + 7}" cy="${y + 5.6}" r="2.100"/><circle fill="#f3c24f" cx="${x + 13.5}" cy="${y + 5.6}" r="2.100"/><circle fill="#7fc278" cx="${x + 20}" cy="${y + 5.6}" r="2.100"/>
  ${inside}`;

/** What is painted on the face of a box, over 148 x 112 (96 x 76 the small ones). */
function faceOf({ kind, picture, numbers }: Pick<Job, 'kind' | 'picture' | 'numbers'>): string {
  switch (kind) {
    case 'photo':
      return `${framed(picture ?? 'hills', -62, -101, 0.98)}
        <path class="six-arrow" d="M27 -92Q45 -92 48 -76M41 -80L48.500 -74L53 -83"/>
        ${framed(picture ?? 'hills', 36, -66, 0.36)}`;
    case 'stars': {
      const at = [
        [-46, -84, 1],
        [-24, -70, 0.7],
        [-6, -86, 1.1],
        [14, -68, 0.8],
        [30, -84, 0.7],
        [46, -72, 1],
        [-40, -62, 0.6],
        [0, -60, 0.7],
        [38, -58, 0.6],
      ];
      const stars = at.map(
        ([x, y, s]) =>
          `<path fill="#f3c24f" transform="translate(${x} ${y}) scale(${s})" d="${STAR}"/>`,
      );
      return windowOf(-60, -106, 120, 56, stars.join(''), '#2f3560');
    }
    case 'sort':
      return `
        ${['C', 'A', 'B'].map((letter, i) => tile(letter, -42 + i * 31, -91)).join('')}
        ${['A', 'B', 'C'].map((letter, i) => tile(letter, -42 + i * 31, -61)).join('')}
        <path class="six-arrow six-arrow--ink" d="M44 -94Q62 -78 46 -62M57 -65L44.500 -60.500L48 -73"/>
        ${[
          [-66, -103],
          [66, -103],
          [-66, -18],
          [66, -18],
        ]
          .map(([x, y]) => `<circle class="six-rivet" cx="${x}" cy="${y}" r="3.200"/>`)
          .join('')}`;
    case 'sum':
      return `${tile(String(numbers[0]), -27, -58, 26, 28)}${tile(String(numbers[1]), 27, -58, 26, 28)}
        <path class="six-arrow" d="M-7 -58H7M0 -65V-51"/>`;
    case 'button': {
      const page = windowOf(
        -39,
        -72,
        78,
        36,
        `<rect class="six-thin" fill="#fffdf8" x="-28" y="-57" width="44" height="16" rx="5"/>
         <path fill="#f3c24f" d="M-26.500 -56H2L-4 -42H-23Q-26.500 -42 -26.500 -46Z"/>
         <g transform="translate(4 -47) rotate(38)"><rect class="six-thin" fill="#f3c24f" x="-6" y="-7" width="12" height="9" rx="2"/><rect class="six-thin" fill="#c9d3da" x="-5" y="-12" width="10" height="5"/><rect class="six-thin" fill="#b05c34" x="-2.500" y="-29" width="5" height="17" rx="2"/></g>`,
        '#d6e5f6',
      );
      // Up and smaller: under it there has to be room for the word, that has a "p" and a "t".
      return `<g transform="translate(0 -10) scale(0.86)">${page}</g>`;
    }
  }
}

/** Letters of this many units on a box, up to what fits, and how far from its foot they are. */
const LETTERS = { size: 17, y: -30 };
const SMALL_LETTERS = { size: 15, y: -27 };
const LETTER = 0.61;

/** Draws the job on a box that `drawBox` has just made. */
export function paintJob(box: Element, job: Job): void {
  const { small } = boxOf(job);
  const words = BOX_WORDS[job.kind];
  const letters = small ? SMALL_LETTERS : LETTERS;
  const size = Math.min(letters.size, ((small ? 96 : 148) - 14) / (words.length * LETTER));
  const g = svgEl(box, 'g', { class: 'six-face' });
  g.innerHTML = `${faceOf(job)}
    <text class="six-words" y="${letters.y}" text-anchor="middle" font-size="${size.toFixed(1)}">${words}</text>`;
  box.classList.toggle('six-solid', TRAITS[job.kind].solid);
}

/** A box with its job, inside `parent`. */
export function drawJob(parent: SVGGElement, job: Job): void {
  drawBox(parent, boxOf(job));
  if (parent.firstElementChild) paintJob(parent.firstElementChild, job);
}

const BLADE = 'M-7 4L-8.500 -58Q-7 -84 2 -92Q8 -70 7 4Z';
const HANDLE = 'M-4 0C-4 14 -8 18 -14 24';

/** Big scissors standing on their handles: a box falls between the blades. Its foot is at 0 0. */
export const SCISSORS_SVG = `
  <ellipse class="six-shadow" cx="0" cy="0" rx="46" ry="8"/>
  <g transform="translate(0 -50)">
    <g class="six-blade six-blade--l">
      <path class="six-steel" d="${BLADE}"/>
      <path class="six-arm-ink" d="${HANDLE}"/><path class="six-arm" d="${HANDLE}"/>
      <ellipse class="six-ring" cx="-21" cy="33" rx="13" ry="14"/>
    </g>
    <g class="six-blade six-blade--r">
      <g transform="scale(-1 1)">
        <path class="six-steel" d="${BLADE}"/>
        <path class="six-arm-ink" d="${HANDLE}"/><path class="six-arm" d="${HANDLE}"/>
        <ellipse class="six-ring" cx="-21" cy="33" rx="13" ry="14"/>
      </g>
    </g>
    <circle class="six-pivot" cx="0" cy="0" r="5"/>
  </g>`;

/** The bin, with its foot at 0 0. */
export const TRASH_SVG = `
  <ellipse class="six-shadow" cx="0" cy="0" rx="42" ry="8"/>
  <path class="six-can" d="M-36 -68L-29 -2Q0 5 29 -2L36 -68Z"/>
  <path class="six-thin" d="M-17 -60L-14 -8M0 -60V-6M17 -60L14 -8"/>
  <g class="six-lid"><path class="six-can six-can--lid" d="M-42 -68Q-42 -79 -30 -79H30Q42 -79 42 -68Z"/>
    <path class="six-can six-can--lid" d="M-10 -79V-87H10V-79"/></g>`;

/**
 * The mouth of the tube, open to the left: it takes the box up to the other room. The wall is
 * `reach` away from its middle.
 */
export const mouthSvg = (reach: number): string => `
  <path class="six-tube" d="M${reach - 32} -62V-48Q${reach - 34} -34 8 -44L2 44Q${reach - 4} 34 ${reach - 4} -20V-62Z"/>
  <ellipse class="six-tube" cx="2" cy="0" rx="15" ry="47"/>
  <ellipse class="six-mouth" cx="0" cy="0" rx="8.5" ry="37"/>`;

/** The rest of it, up to the ceiling, that is at `top`. */
export const pipeSvg = (reach: number, top: number): string => `
  <path class="six-tube" d="M${reach - 32} ${top}V-58H${reach - 4}V${top}Z"/>`;
