import { PRIMES_FILE, PRIMES_WORKER_OF_FILE } from './count-primes.snippet';

/**
 * Lesson 13, plan B: the same count when there is no worker available.
 */
export const DEGRADATION_SNIPPETS: Record<string, string> = {
  'main.js': `import { contar } from './plan-b.js';

// Quien la usa no sabe quién hizo la cuenta.
console.log('Hay', await contar(5_000_000), 'primos');`,

  'plan-b.js': `import { contarPrimos } from './primos.js';

export async function contar(hasta) {
  if (typeof Worker !== 'undefined') {
    try {
      return await contarEnWorker(hasta);
    } catch {
      // Hay workers, pero este no arrancó o falló.
    }
  }
  // Plan B: la misma cuenta, aunque ocupe a main.
  return contarPrimos(hasta);
}

function contarEnWorker(hasta) {
  return new Promise((listo, fallo) => {
    const worker = new Worker(
      new URL('./primos.worker.js', import.meta.url),
      { type: 'module' },
    );
    worker.onmessage = ({ data }) => {
      worker.terminate();
      listo(data);
    };
    worker.onerror = () => {
      worker.terminate();
      fallo();
    };
    worker.postMessage(hasta);
  });
}`,

  'primos.worker.js': PRIMES_WORKER_OF_FILE,

  'primos.js': PRIMES_FILE,
};
