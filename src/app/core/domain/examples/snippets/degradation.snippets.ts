/**
 * Lesson 13, plan B: the same task when there is no worker available.
 */
export const DEGRADATION_SNIPPETS: Record<string, string> = {
  'con-plan-b.js': `import { countPrimesUpTo } from './primes.js';
import { contarEnWorker } from './contar-en-worker.js';

// El MISMO trabajo, por dos caminos. El resultado es idéntico.
export async function contar(limit) {
  if (typeof Worker !== 'undefined') {
    try {
      return await contarEnWorker(limit); // lo ideal
    } catch {
      // Hay workers, pero este falló: seguimos con el plan B.
    }
  }
  return countPrimesUpTo(limit); // plan B: en main, y se congela
}`,

  'contar-en-worker.js': `// Lo ideal: un worker, envuelto en una promesa.
export function contarEnWorker(limit) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL('./primes.worker.js', import.meta.url),
      { type: 'module' },
    );
    worker.onmessage = ({ data }) => {
      worker.terminate();
      resolve(data.count);
    };
    worker.onerror = (e) => {
      e.preventDefault();
      worker.terminate();
      reject(new Error(e.message ?? 'el worker falló'));
    };
    worker.postMessage({ command: 'compute', limit });
  });
}`,
};
