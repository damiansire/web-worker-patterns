import { FIX_PHOTO } from './fix-photo.snippet';
import { typed } from './typed';

export const FIX_PHOTO_ANGULAR = typed('arreglar.js', FIX_PHOTO, {
  'promedio(foto, x, y, color) {': `promedio(
  foto: ImageData,
  x: number,
  y: number,
  color: number,
) {`,
  '  foto,\n  desde': '  foto: ImageData,\n  desde',
});
