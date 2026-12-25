import { InAngular } from '../code-flavor';
import { PRIMES_WORKER_ANGULAR } from './count-primes.snippet';

/** The code of `worker-pool.snippets.ts`, file by file, as it reads in Angular. */
export const WORKER_POOL_ANGULAR: Record<string, InAngular> = {
  'pool.js': {
    file: 'equipo-de-workers.ts',
    note: 'El equipo vive en un servicio: toda la app comparte los mismos 4 workers.',
    code: `import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class EquipoDeWorkers {
  readonly hechas = signal(0);
  private cajas: number[] = [];
  private readonly equipo = [1, 2, 3, 4].map(
    () => new Worker(
      new URL('./primos.worker', import.meta.url),
      { type: 'module' },
    ),
  );

  /** Cada caja dice hasta dónde contar primos. */
  repartir(cajas: number[]) {
    this.cajas = [...cajas];
    this.hechas.set(0);
    this.equipo.forEach((w) => this.darleOtra(w));
  }

  private darleOtra(worker: Worker) {
    const caja = this.cajas.shift();
    if (!caja) return; // no queda ninguna: descansa
    worker.onmessage = () => {
      this.hechas.update((n) => n + 1);
      this.darleOtra(worker); // terminó: otra
    };
    worker.postMessage(caja);
  }
}`,
  },

  'primos.worker.js': PRIMES_WORKER_ANGULAR,

  'sin-pool.js': {
    file: 'sin-equipo.ts',
    note: 'El mismo problema: 24 cajas abren 24 hilos.',
    code: `import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class SinEquipo {
  readonly hechas = signal(0);

  repartir(cajas: number[]) {
    for (const caja of cajas) {
      const worker = new Worker(
        new URL('./primos.worker', import.meta.url),
        { type: 'module' },
      );
      worker.onmessage = () => {
        this.hechas.update((n) => n + 1);
        worker.terminate();
      };
      worker.postMessage(caja);
    }
  }
}`,
  },
};
