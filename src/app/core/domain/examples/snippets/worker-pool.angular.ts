import { InAngular } from '../code-flavor';

/** The code of `worker-pool.snippets.ts`, file by file, as it reads in Angular. */
export const WORKER_POOL_ANGULAR: Record<string, InAngular> = {
  'pool.js': {
    file: 'equipo-de-workers.ts',
    note: 'El equipo vive en un servicio: toda la app comparte los mismos 4 workers.',
    code: `import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class EquipoDeWorkers {
  readonly hechas = signal(0);
  private cola: number[] = [];
  private readonly equipo = Array.from({ length: 4 }, () => new Worker(
    new URL('./primes.worker', import.meta.url),
    { type: 'module' },
  ));

  /** Cada número es una tarea: hasta dónde contar primos. */
  procesar(tareas: number[]) {
    this.cola = [...tareas];
    this.hechas.set(0);
    for (const worker of this.equipo) this.siguiente(worker);
  }

  private siguiente(worker: Worker) {
    const limit = this.cola.shift();
    if (limit === undefined) return; // no queda nada: descansa
    worker.onmessage = () => {
      this.hechas.update((n) => n + 1);
      this.siguiente(worker); // terminó: agarra otra
    };
    worker.postMessage({ command: 'compute', limit });
  }
}`,
  },

  'sin-pool.js': {
    file: 'sin-equipo.ts',
    note: 'El mismo problema: 24 tareas abren 24 hilos.',
    code: `import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class SinEquipo {
  readonly hechas = signal(0);

  procesar(tareas: number[]) {
    for (const limit of tareas) {
      const worker = new Worker(
        new URL('./primes.worker', import.meta.url),
        { type: 'module' },
      );
      worker.onmessage = () => {
        this.hechas.update((n) => n + 1);
        worker.terminate();
      };
      worker.postMessage({ command: 'compute', limit });
    }
  }
}`,
  },
};
