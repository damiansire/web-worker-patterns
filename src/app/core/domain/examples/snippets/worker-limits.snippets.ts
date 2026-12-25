import { PRIMES_WORKER } from './count-primes.snippet';

/**
 * Lesson 09, not enough hands: the same pile for one worker, for as many as fit and for twice.
 */
export const WORKER_LIMITS_SNIPPETS: Record<string, string> = {
  'medir.js': `// Cuántos hilos entran a la vez, según el navegador. Es una pista:
// puede informar menos.
const lugar = navigator.hardwareConcurrency;

// Siempre la misma pila. Lo que cambia es cuántos workers la hacen.
const cajas = Math.max(32, lugar * 2);

function medir(workers) {
  return new Promise((listo) => {
    const inicio = performance.now();
    let sinEmpezar = cajas;
    let sinTerminar = cajas;

    function trabajar() {
      const worker = new Worker(
        new URL('./primos.worker.js', import.meta.url),
        { type: 'module' },
      );
      const agarrarOtra = () => {
        if (sinEmpezar === 0) return worker.terminate();
        sinEmpezar--;
        worker.postMessage(400_000);
      };
      worker.onmessage = () => {
        sinTerminar--;
        if (sinTerminar === 0) listo(performance.now() - inicio);
        agarrarOtra();
      };
      agarrarOtra();
    }

    for (let i = 0; i < workers; i++) trabajar();
  });
}

for (const workers of [1, lugar, lugar * 2]) {
  console.log(workers, 'workers:', await medir(workers), 'ms');
}`,

  'primos.worker.js': PRIMES_WORKER,
};
