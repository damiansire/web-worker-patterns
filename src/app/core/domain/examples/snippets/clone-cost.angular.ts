import { InAngular } from '../code-flavor';

/** The code of `clone-cost.snippets.ts`, file by file, as it reads in Angular. */
export const CLONE_COST_ANGULAR: Record<string, InAngular> = {
  'clone-cost.worker.js': 'same',

  'medir.js': {
    file: 'medidor-de-copia.ts',
    note: 'Las mediciones van a un signal: el gráfico crece con cada una.',
    code: `import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { crearDatos } from './crear-datos';

@Injectable()
export class MedidorDeCopia {
  readonly curva = signal<{ size: number; ms: number }[]>([]);
  private readonly worker = new Worker(
    new URL('./clone-cost.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  async medirTodo() {
    this.curva.set([]);
    for (const size of [500, 1000, 2000, 4000, 8000]) {
      const ms = await this.medir(crearDatos(size, 3));
      this.curva.update((puntos) => [...puntos, { size, ms }]);
    }
  }

  private medir(datos: unknown): Promise<number> {
    return new Promise((resolve) => {
      const inicio = performance.now();
      this.worker.onmessage = (e) => {
        void e.data; // la copia de vuelta se paga al leerla
        resolve(performance.now() - inicio);
      };
      this.worker.postMessage({ id: 1, datos });
    });
  }
}`,
  },

  'crear-datos.js': {
    file: 'crear-datos.ts',
    note: 'Es una función suelta, igual que sin Angular: solo suma los tipos.',
    code: `// size: cuántos registros. depth: cuántos objetos hay uno adentro
// del otro en cada registro. Más niveles, más objetos para copiar.
export function crearDatos(size: number, depth: number): object[] {
  return Array.from({ length: size }, (_, i) => {
    let nodo: object = { i, v: i * 2, label: 'item-' + i };
    for (let nivel = 0; nivel < depth; nivel++) nodo = { nivel, nodo };
    return nodo;
  });
}`,
  },
};
