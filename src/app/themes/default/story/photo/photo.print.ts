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

const { width, height } = PHOTO;
/** Big enough for the box, that is the biggest place where one goes. */
const PRINT = { width: width / 2, height: height / 2 };

const old = new Map<Picture, ImageData>();

/** The old photo, as it came. Read once: it is on the page, on the box and in every new go. */
export function oldImage(picture: Picture): ImageData {
  let image = old.get(picture);
  if (!image) old.set(picture, (image = new ImageData(oldPhoto(picture), width)));
  return image;
}

/** As it was when it was new: one look at each point is enough for something this small. */
function newImage(picture: Picture): ImageData {
  const image = new ImageData(width, height);
  for (let row = 0, at = 0; row < height; row++) {
    for (let col = 0; col < width; col++, at += 4) {
      image.data.set(colorAt(picture, col, row), at);
      image.data[at + 3] = 255;
    }
  }
  return image;
}

function print(image: ImageData): string {
  const whole = document.createElement('canvas');
  Object.assign(whole, PHOTO);
  whole.getContext('2d')?.putImageData(image, 0, 0);
  const small = document.createElement('canvas');
  Object.assign(small, PRINT);
  small.getContext('2d')?.drawImage(whole, 0, 0, PRINT.width, PRINT.height);
  return small.toDataURL('image/jpeg', 0.85);
}

const prints = new Map<Picture, Print>();

/** The box that brings it. */
export const photoBox = (picture: Picture): Box => ({ words: [], print: printsOf(picture) });

/** The photo in small, old and fixed, for whoever carries it: a box, or the worker when he is done. */
export function printsOf(picture: Picture): Print {
  let both = prints.get(picture);
  if (!both) {
    both = { old: print(oldImage(picture)), fixed: print(newImage(picture)) };
    prints.set(picture, both);
  }
  return both;
}
