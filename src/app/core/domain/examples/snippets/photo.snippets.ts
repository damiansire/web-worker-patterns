import { FIX_PHOTO } from './fix-photo.snippet';

/**
 * Lesson 04, giving the heavy work away: the same photo in a worker and in main.
 */
export const PHOTO_SNIPPETS: Record<string, string> = {
  'en-un-worker.js': `// Main le pasa la foto al worker y queda libre: la
// página sigue contestando.
const worker = new Worker(
  new URL('./foto.worker.js', import.meta.url),
  { type: 'module' },
);

// Un canvas de la página, con la foto ya puesta.
const lienzo = document.querySelector('canvas');
const pincel = lienzo.getContext('2d');

// Vuelve de a franjas, y cada una se ve enseguida.
worker.onmessage = ({ data: { franja, y } }) =>
  pincel.putImageData(franja, 0, y);

const { width, height } = lienzo;
const foto = pincel.getImageData(
  0, 0, width, height,
);
worker.postMessage(foto);`,

  'en-main.js': `import { arreglar } from './arreglar.js';

// El MISMO trabajo en main: hasta que termina, la
// página no dibuja ni atiende un solo clic.
const lienzo = document.querySelector('canvas');
const pincel = lienzo.getContext('2d');
const { width, height } = lienzo;
const foto = pincel.getImageData(
  0, 0, width, height,
);

// También va de a franjas, pero recién se ven al
// final, todas juntas.
const ALTO = 10;
for (let y = 0; y < height; y += ALTO) {
  const franja = arreglar(foto, y, y + ALTO);
  pincel.putImageData(franja, 0, y);
}`,

  'foto.worker.js': `import { arreglar } from './arreglar.js';

// Recibe la foto y manda cada franja ni bien está.
const ALTO = 10;

addEventListener('message', ({ data: foto }) => {
  for (let y = 0; y < foto.height; y += ALTO) {
    const franja = arreglar(foto, y, y + ALTO);
    postMessage({ franja, y });
  }
});`,

  'arreglar.js': FIX_PHOTO,
};
