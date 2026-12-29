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

type Side = keyof Print;
const MAKES: Readonly<Record<Side, (picture: Picture) => string>> = {
  old: (picture) => print(oldPhoto(picture, STEP)),
  fixed: (picture) => print(newPhoto(picture)),
};
const prints = new Map<Picture, Partial<Print>>();

function withSide(picture: Picture, side: Side): Partial<Print> {
  const made = prints.get(picture) ?? {};
  made[side] ??= MAKES[side](picture);
  prints.set(picture, made);
  return made;
}

/** The photo in small, old and fixed: for the box that brings it, or for whoever holds it up. */
export function printsOf(picture: Picture): Print {
  withSide(picture, 'old');
  return withSide(picture, 'fixed') as Print;
}

const whenIdle = (act: () => void) =>
  'requestIdleCallback' in window
    ? requestIdleCallback(act, { timeout: 1500 })
    : setTimeout(act, 60);

/**
 * The same, before they are needed: one side at a time, while main has nothing else to do. Whoever
 * opens a screen with several of them doesn't wait for him.
 */
export function printAhead(pictures: readonly Picture[]): void {
  const sides = pictures.flatMap((picture) =>
    (['old', 'fixed'] as const).map((side) => ({ picture, side })),
  );
  const makeOne = () => {
    const next = sides.shift();
    if (!next) return;
    withSide(next.picture, next.side);
    whenIdle(makeOne);
  };
  whenIdle(makeOne);
}

/** The box that brings it. */
export const photoBox = (picture: Picture): Box => ({ words: [], print: printsOf(picture) });
