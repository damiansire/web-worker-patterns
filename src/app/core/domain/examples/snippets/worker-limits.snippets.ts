import { BOXES_WORKER } from './open-box.snippet';

/**
 * Lesson 09, not enough hands: the same truck for one worker, for as many as fit and for twice.
 */
export const WORKER_LIMITS_SNIPPETS: Record<string, string> = {
  'medir.js': `// Cuántos hilos entran a la vez. Es una pista: el
// navegador puede informar menos.
const lugar = navigator.hardwareConcurrency;

// El camión trae siempre las mismas cajas: cambia
// cuántos workers lo descargan.
const CAJAS = Math.max(32, lugar * 2);

async function medir(workers) {
  const inicio = performance.now();
  let quedan = CAJAS;

  const trabajar = () => new Promise((listo) => {
    const worker = new Worker(
      new URL('./cajas.worker.js', import.meta.url),
      { type: 'module' },
    );
    // Agarra una y, cuando la termina, otra.
    function agarrar() {
      if (quedan === 0) {
        worker.terminate();
        return listo();
      }
      quedan--;
      worker.postMessage(1); // lo que pesa
    }
    worker.onmessage = agarrar;
    agarrar();
  });

  await Promise.all(
    Array.from({ length: workers }, trabajar),
  );
  return performance.now() - inicio;
}

for (const workers of [1, lugar, lugar * 2]) {
  const ms = await medir(workers);
  console.log(workers, 'workers:', ms, 'ms');
}`,

  'cajas.worker.js': BOXES_WORKER,
};
