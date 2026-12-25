import { FIX_PHOTO } from './fix-photo.snippet';

/**
 * Lesson 13, plan B: the same job when there is no worker available.
 */
export const DEGRADATION_SNIPPETS: Record<string, string> = {
  'main.js': `import { arreglada } from './plan-b.js';

// Un canvas de la página, con la foto ya puesta.
const lienzo = document.querySelector('canvas');
const pincel = lienzo.getContext('2d');
const { width, height } = lienzo;
const foto = pincel.getImageData(
  0, 0, width, height,
);

// Quien la pide no sabe quién la arregló.
pincel.putImageData(await arreglada(foto), 0, 0);`,

  'plan-b.js': `import { arreglar } from './arreglar.js';

export async function arreglada(foto) {
  if (typeof Worker !== 'undefined') {
    try {
      return await arreglarEnWorker(foto);
    } catch {
      // Hay workers, pero este no anduvo.
    }
  }
  // Plan B: el mismo trabajo, aunque ocupe a main.
  return arreglar(foto);
}

function arreglarEnWorker(foto) {
  return new Promise((lista, fallo) => {
    const worker = new Worker(
      new URL('./foto.worker.js', import.meta.url),
      { type: 'module' },
    );
    worker.onmessage = ({ data }) => {
      worker.terminate();
      lista(data);
    };
    worker.onerror = () => {
      worker.terminate();
      fallo();
    };
    worker.postMessage(foto);
  });
}`,

  'foto.worker.js': `import { arreglar } from './arreglar.js';

// Recibe la foto vieja y contesta con la arreglada.
addEventListener('message', ({ data: foto }) => {
  postMessage(arreglar(foto));
});`,

  'arreglar.js': FIX_PHOTO,
};
