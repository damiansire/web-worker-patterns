import { InAngular } from '../code-flavor';

/** The code of `worker-limits.snippets.ts`, file by file, as it reads in Angular. */
export const WORKER_LIMITS_ANGULAR: Record<string, InAngular> = {
  'cuantos-nucleos.js': 'same',

  'medir-workers.js': {
    file: 'medidor.ts',
    note: 'No dibuja nada, así que va en un servicio. Los workers se cierran al terminar cada uno.',
    code: `import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Medidor {
  /** Corre k workers a la vez y dice cuánto tardaron todos. */
  async medir(k: number, limit: number): Promise<number> {
    const inicio = performance.now();
    await Promise.all(Array.from({ length: k }, () => this.correr(limit)));
    return performance.now() - inicio;
  }

  private correr(limit: number): Promise<void> {
    return new Promise((listo) => {
      const worker = new Worker(
        new URL('./primes.worker', import.meta.url),
        { type: 'module' },
      );
      worker.onmessage = () => {
        worker.terminate();
        listo();
      };
      worker.postMessage({ command: 'compute', limit });
    });
  }
}`,
  },
};
