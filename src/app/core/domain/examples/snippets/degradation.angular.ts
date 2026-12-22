import { InAngular } from '../code-flavor';

/** The code of `degradation.snippets.ts`, file by file, as it reads in Angular. */
export const DEGRADATION_ANGULAR: Record<string, InAngular> = {
  'con-plan-b.js': {
    file: 'contador-de-primos.ts',
    note: 'Va en un servicio, y quien lo usa no sabe qué camino tomó. También sirve con SSR: en el servidor no hay Worker.',
    code: `import { Injectable } from '@angular/core';
import { contarEnWorker } from './contar-en-worker';
import { countPrimesUpTo } from './primes';

@Injectable({ providedIn: 'root' })
export class ContadorDePrimos {
  async contar(limit: number): Promise<number> {
    if (typeof Worker !== 'undefined') {
      try {
        return await contarEnWorker(limit); // lo ideal
      } catch {
        // Hay workers, pero este falló: seguimos con el plan B.
      }
    }
    return countPrimesUpTo(limit); // plan B: en main, y se congela
  }
}`,
  },

  'contar-en-worker.js': {
    file: 'contar-en-worker.ts',
    note: 'Es una función suelta, igual que sin Angular: solo suma los tipos.',
    code: `// Lo ideal: un worker, envuelto en una promesa.
export function contarEnWorker(limit: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL('./primes.worker', import.meta.url),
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
  },
};
