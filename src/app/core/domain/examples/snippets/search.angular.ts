import { InAngular } from '../code-flavor';

/** The code of `search.snippets.ts`, file by file, as it reads in Angular. */
export const SEARCH_ANGULAR: Record<string, InAngular> = {
  'una-por-letra.js': {
    file: 'una-por-letra.ts',
    note: 'Pasa igual en Angular: cada letra es un pedido más en la fila del worker.',
    code: `import { DestroyRef, inject, Injectable, signal } from '@angular/core';

@Injectable()
export class UnaPorLetra {
  readonly hallados = signal<string[]>([]);
  private readonly worker = new Worker(
    new URL('./buscar.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    // Muestra lo que llega, lo quieras o no.
    this.worker.onmessage = ({ data }) => {
      this.hallados.set(data.hallados);
    };
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  /** Va en (input): se llama en cada letra. */
  buscar(texto: string) {
    this.worker.postMessage(texto);
  }
}`,
  },

  'solo-la-ultima.js': {
    file: 'solo-la-ultima.ts',
    note: 'Lo mismo, en un servicio: la plantilla llama a buscar() y muestra hallados().',
    code: `import { DestroyRef, inject, Injectable, signal } from '@angular/core';

@Injectable()
export class SoloLaUltima {
  readonly hallados = signal<string[]>([]);
  private ocupado = false;
  // Uno solo: el más nuevo.
  private guardado: string | null = null;
  private readonly worker = new Worker(
    new URL('./buscar.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    this.worker.onmessage = ({ data }) => {
      this.hallados.set(data.hallados);
      this.ocupado = false;
      if (this.guardado !== null) this.pedir(this.guardado);
    };
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  /** Va en (input): se llama en cada letra. */
  buscar(texto: string) {
    // Mientras busca, el pedido espera en main.
    if (this.ocupado) this.guardado = texto;
    else this.pedir(texto);
  }

  private pedir(texto: string) {
    this.worker.postMessage(texto);
    this.ocupado = true;
    this.guardado = null;
  }
}`,
  },

  'buscar.worker.js': 'same',
};
