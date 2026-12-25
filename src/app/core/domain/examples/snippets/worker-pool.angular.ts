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

  'a-mano.js': {
    file: 'reparto-a-mano.ts',
    note: 'Lo que conviene evitar: el que termina antes no puede ayudar a los demás.',
    code: `import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class RepartoAMano {
  readonly hechas = signal(0);
  private readonly equipo = [1, 2, 3, 4].map(() => {
    const worker = new Worker(
      new URL('./primos.worker', import.meta.url),
      { type: 'module' },
    );
    worker.onmessage = () =>
      this.hechas.update((n) => n + 1);
    return worker;
  });

  /** De antemano: al 1, al 2, al 3, al 4 y al 1. */
  repartir(cajas: number[]) {
    this.hechas.set(0);
    cajas.forEach((caja, i) => {
      // Si está ocupado, la caja lo espera a él.
      this.equipo[i % 4].postMessage(caja);
    });
  }
}`,
  },

  'primos.worker.js': PRIMES_WORKER_ANGULAR,
};
