import { InAngular } from '../code-flavor';
import { PRIMES_WORKER_ANGULAR } from './count-primes.snippet';

/** The code of `worker-limits.snippets.ts`, file by file, as it reads in Angular. */
export const WORKER_LIMITS_ANGULAR: Record<string, InAngular> = {
  'medir.js': {
    file: 'medidor.ts',
    note: 'No dibuja nada, así que va en un servicio: quien lo use muestra los tres tiempos.',
    code: `import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Medidor {
  /** Cuántos hilos entran a la vez (una pista). */
  readonly lugar = navigator.hardwareConcurrency;
  /** El camión trae siempre las mismas cajas. */
  private readonly cajas = Math.max(32, this.lugar * 2);

  async medir(workers: number): Promise<number> {
    const inicio = performance.now();
    let quedan = this.cajas;

    const trabajar = () => new Promise<void>((listo) => {
      const worker = new Worker(
        new URL('./primos.worker', import.meta.url),
        { type: 'module' },
      );
      // Agarra una y, cuando la termina, otra.
      function agarrar() {
        if (quedan === 0) {
          worker.terminate();
          return listo();
        }
        quedan--;
        worker.postMessage(400_000);
      }
      worker.onmessage = agarrar;
      agarrar();
    });

    await Promise.all(
      Array.from({ length: workers }, trabajar),
    );
    return performance.now() - inicio;
  }
}`,
  },

  'primos.worker.js': PRIMES_WORKER_ANGULAR,
};
