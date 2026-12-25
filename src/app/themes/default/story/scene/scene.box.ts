import { svgEl } from './scene.svg';

/**
 * A job, as a black box: a few tiles drawn on it and a couple of words say what is inside. It is
 * the same symbol wherever there is work to do, and a short job comes in a small one.
 */
export interface Box {
  /** Drawn on top, one per tile: very short, like "2". */
  tiles?: readonly string[];
  /** One or two lines. */
  words: readonly string[];
  /** The photo inside, on its face: it doesn't need any words. */
  print?: Print;
  /** One more photo in the same box. */
  second?: Print;
  small?: boolean;
  /** From 1 to 1.5: the bigger the box, the longer the job. */
  size?: number;
  /** With a padlock: it is done in one go or not at all. */
  locked?: boolean;
}

/** A photo in small, as it came and once it is fixed: where each image is. */
export interface Print {
  old: string;
  fixed: string;
}

/** What a job gave: a number and what it counts, a photo, or how a list starts. */
export type Answer = string | { print: Print; second?: Print } | { list: readonly string[] };

/** The heavy job of the lessons that still count. */
export const PRIMES_BOX: Box = { tiles: ['2', '3', '5'], words: ['contar', 'primos'] };

/** Room a letter takes, out of its size (the font is monospaced). */
const LETTER = 0.61;

/** Its measures at size 1. */
const plainSize = (box: Box) => (box.small ? { w: 96, h: 76 } : { w: 148, h: 112 });

/** Where the strap goes around it. */
const STRAP_Y = -23;
/** What the padlock takes over it. */
const LOCK_H = 32;
/** The middle of the padlock, from the foot of the box. */
export const LOCK_Y = STRAP_Y - 8;

/** The measures of a box, in units of the drawing. Its origin is the middle of its foot. */
export function boxSize(box: Box): { w: number; h: number } {
  const { w, h } = plainSize(box);
  const k = box.size ?? 1;
  return { w: w * k, h: h * k };
}

/** The biggest letter that fits every word in `width`, up to `max`. */
export function fitWords(words: readonly string[], width: number, max: number): number {
  const longest = Math.max(1, ...words.map((w) => w.length));
  return Math.min(max, width / (longest * LETTER));
}

/** How wide the paper with an answer is. */
export const ANSWER_W = 150;

/** What a job gave, on a sheet of paper. */
export function drawAnswer(parent: SVGGElement, answer: Answer): void {
  parent.replaceChildren();
  const paper = (height: number) =>
    svgEl(parent, 'rect', {
      class: 'jh-letter-paper',
      x: -ANSWER_W / 2,
      y: -height,
      width: ANSWER_W,
      height,
      rx: 8,
    });
  const line = (words: string, size: number, y: number) => {
    const t = svgEl(parent, 'text', { class: 'jh-card-text', x: 0, y, 'text-anchor': 'middle' });
    t.style.fontSize = `${size.toFixed(1)}px`;
    t.textContent = words;
  };
  if (typeof answer !== 'string') {
    paper(98);
    if ('print' in answer) {
      const { print, second } = answer;
      if (second) both(parent, -49, [print, second], ({ fixed }) => [fixed]);
      else photo(parent, print.fixed, -69, -92, 138);
    } else answer.list.forEach((words, i) => line(words, fitWords([words], 126, 23), -70 + i * 27));
    return;
  }
  paper(76);
  const [, number, what] = /^(\S+)\s*(.*)$/.exec(answer) ?? [, answer, ''];
  line(number!, fitWords([number!], ANSWER_W - 22, 38), what ? -38 : -26);
  if (what) line(what, 21, -14);
}

/** A photo, `width` wide, with its corner there. */
const photo = (parent: SVGElement, href: string, x: number, y: number, width: number) =>
  svgEl(parent, 'image', { href, x, y, width, height: (width * 5) / 8 });

/** Two photos where there is room for one: smaller, one a bit over the other. `cy`: their middle. */
function both(
  parent: SVGElement,
  cy: number,
  prints: readonly Print[],
  images: (print: Print) => string[],
): void {
  prints.forEach((print, i) => {
    const side = i ? 1 : -1;
    const card = svgEl(parent, 'g', {
      transform: `translate(${side * 27} ${cy + side * 13}) rotate(${side * 4})`,
    });
    svgEl(card, 'rect', { class: 'jh-print', x: -43, y: -28, width: 86, height: 56, rx: 4 });
    images(print).forEach((href, over) => {
      const image = photo(card, href, -40, -25, 80);
      if (over) image.classList.add('jh-print-old');
    });
  });
}

/** Draws the box inside `parent`, instead of whatever was there. */
export function drawBox(parent: SVGGElement, box: Box): void {
  parent.replaceChildren();
  const g = svgEl(parent, 'g', { transform: `scale(${box.size ?? 1})` });
  const { w, h } = plainSize(box);
  const x = -w / 2;
  svgEl(g, 'rect', { class: 'jh-block-side', x, y: -h, width: w, height: h, rx: 12 });
  svgEl(g, 'rect', { class: 'jh-block-face', x, y: -h, width: w, height: h - 8, rx: 12 });
  svgEl(g, 'rect', { class: 'jh-strap', x, y: STRAP_Y, width: w, height: 9 });

  const text = (words: string, cls: string, size: number, cx: number, y: number) => {
    const t = svgEl(g, 'text', { class: cls, x: cx, y, 'text-anchor': 'middle' });
    t.style.fontSize = `${size.toFixed(1)}px`;
    t.textContent = words;
  };
  // The old one goes over the other: when it is taken away, the other had been there all along.
  if (box.print && box.second) {
    both(g, -h + 46, [box.print, box.second], ({ fixed, old }) => [fixed, old]);
    return;
  }
  if (box.print) {
    svgEl(g, 'rect', { class: 'jh-print', x: -65, y: -h + 4, width: 130, height: 84, rx: 5 });
    photo(g, box.print.fixed, -60, -h + 8.5, 120);
    photo(g, box.print.old, -60, -h + 8.5, 120).classList.add('jh-print-old');
    return;
  }
  const tiles = box.tiles ?? [];
  tiles.forEach((tile, i) => {
    const cx = (i - (tiles.length - 1) / 2) * 38;
    svgEl(g, 'rect', { class: 'jh-tile', x: cx - 16, y: -h + 9, width: 32, height: 29, rx: 5 });
    text(tile, 'jh-tile-text', tile.length > 1 ? 17 : 21, cx, -h + 31);
  });

  if (box.locked) {
    const lock = svgEl(g, 'g', { transform: `translate(0 ${LOCK_Y})` });
    for (const cls of ['jh-lock-ink', 'jh-lock-loop']) {
      svgEl(lock, 'path', { class: cls, d: 'M-11 -4V-13A11 11 0 0 1 11 -13V-4' });
    }
    svgEl(lock, 'rect', { class: 'jh-lock', x: -20, y: -7, width: 40, height: 31, rx: 6 });
    svgEl(lock, 'path', { class: 'jh-lock-hole', d: 'M0 5V13' });
  }

  // The words share what is left between the tiles and the strap, with air for the tail of a "p".
  const top = -h + (tiles.length ? 38 : 6);
  const line = (STRAP_Y - (box.locked ? LOCK_H : 0) - top) / box.words.length;
  const size = fitWords(box.words, w - 18, Math.min(line * 0.9, box.small ? 30 : 26));
  box.words.forEach((words, i) =>
    text(words, 'jh-block-words', size, 0, top + line * (i + 0.5) + size * 0.28),
  );
}
