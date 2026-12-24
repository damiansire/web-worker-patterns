import { InAngular } from '../code-flavor';

/** The code of `clone-cost.snippets.ts`, file by file, as it reads in Angular. */
export const CLONE_COST_ANGULAR: Record<string, InAngular> = {
  'medir.js': {
    file: 'medidor-de-copia.ts',
    note: 'Las mediciones van a un signal: el gráfico crece con cada una.',
    code: `import { DestroyRef, inject, Injectable, signal } from '@angular/core';

// El mismo texto, entero o cortado en muchos objetos.
function armarCaja(megas: number, pedazos: number) {
  const texto = 'x'.repeat((megas * 1024 * 1024) / pedazos);
  return Array.from({ length: pedazos }, (_, i) => ({ i, texto }));
}

@Injectable()
export class MedidorDeCopia {
  readonly curva = signal<{ megas: number; ms: number }[]>([]);
  private readonly worker = new Worker(
    new URL('./clone-cost.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  medirTodo() {
    for (const megas of [1, 2, 4, 8]) {
      const ms = this.medir(armarCaja(megas, 200_000));
      this.curva.update((puntos) => [...puntos, { megas, ms }]);
    }
  }

  // La copia se hace acá adentro, en postMessage: la hace main.
  private medir(caja: object[]): number {
    const inicio = performance.now();
    this.worker.postMessage(caja);
    return performance.now() - inicio;
  }
}`,
  },

  'clone-cost.worker.js': 'same',
};
