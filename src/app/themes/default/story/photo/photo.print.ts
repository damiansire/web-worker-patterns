import { colorAt, PHOTO, Picture } from '../../../../core/domain/workers/photo.pictures';
import { oldPhoto } from '../../../../core/domain/workers/photo.worker.logic';
import type { Box, Print } from '../scene/scene.box';

/** What a screen reader says of each photo. */
export const PHOTO_NAMES: Readonly<Record<Picture, string>> = {
  beach: 'main en la playa',
  snow: 'main en la nieve, con un muñeco',
  cake: 'main y el worker con una torta de cumpleaños',
  camp: 'main y el worker de campamento',
};

/** One point out of so many, each way: enough for a box, and main makes it in no time. */
const STEP = 2;
const width = PHOTO.width / STEP;
const height = PHOTO.height / STEP;

/** As it was when it was new. */
function newPhoto(picture: Picture): Uint8ClampedArray<ArrayBuffer> {
  const points = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let at = 0; at < points.length; at += 4) {
    const col = (at / 4) % width;
    points.set(colorAt(picture, (col + 0.5) * STEP, ((at / 4 - col) / width + 0.5) * STEP), at);
  }
  return points;
}

function print(points: Uint8ClampedArray<ArrayBuffer>): string {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  // Read back right away: on the graphics card, main would stop and wait for it.
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx?.putImageData(new ImageData(points, width), 0, 0);
  return canvas.toDataURL('image/jpeg', 0.85);
}

const prints = new Map<Picture, Print>();

/** The photo in small, old and fixed: for the box that brings it, or for whoever holds it up. */
export function printsOf(picture: Picture): Print {
  let both = prints.get(picture);
  if (!both) {
    both = { old: print(oldPhoto(picture, STEP)), fixed: print(newPhoto(picture)) };
    prints.set(picture, both);
  }
  return both;
}

/** The box that brings it. */
export const photoBox = (picture: Picture): Box => ({ words: [], print: printsOf(picture) });
