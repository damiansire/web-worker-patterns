import { InAngular } from '../code-flavor';

/** The code of `worker-limits.snippets.ts`, file by file, as it reads in Angular. */
export const WORKER_LIMITS_ANGULAR: Record<string, InAngular> = {
  'medir.js': {
    file: 'medidor.ts',
    note: 'No dibuja nada, así que va en un servicio: quien lo use muestra los tres tiempos.',
    code: `import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Medidor {
  /** Cuántos hilos entran a la vez, según el navegador: es una pista. */
  readonly lugar = navigator.hardwareConcurrency;
  /** Siempre la misma pila: cambia cuántos workers la hacen. */
  private readonly cajas = Math.max(32, this.lugar * 2);

  medir(workers: number): Promise<number> {
    return new Promise((listo) => {
      const inicio = performance.now();
      let sinEmpezar = this.cajas;
      let sinTerminar = this.cajas;

      const trabajar = () => {
        const worker = new Worker(
          new URL('./primos.worker', import.meta.url),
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
      };

      for (let i = 0; i < workers; i++) trabajar();
    });
  }
}`,
  },

  'primos.worker.js': 'same',
};
