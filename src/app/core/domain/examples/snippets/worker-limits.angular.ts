import { InAngular } from '../code-flavor';
import { BOXES_WORKER_ANGULAR } from './open-box.angular';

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
        new URL('./cajas.worker', import.meta.url),
        { type: 'module' },
      );
      // Agarra una y, cuando la termina, otra.
      function agarrar() {
        if (quedan === 0) {
          worker.terminate();
          return listo();
        }
        quedan--;
        worker.postMessage(1);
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

  'cajas.worker.js': BOXES_WORKER_ANGULAR,
};
