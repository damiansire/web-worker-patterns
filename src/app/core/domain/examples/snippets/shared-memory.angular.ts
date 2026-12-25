import { InAngular } from '../code-flavor';

/** The code of `shared-memory.snippets.ts`, file by file, as it reads in Angular. */
export const SHARED_MEMORY_ANGULAR: Record<string, InAngular> = {
  'main.js': {
    file: 'pared-compartida.ts',
    note: 'Un signal no se entera de lo que cambia en esa memoria: hay que mirarla y pasárselo.',
    code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-pared-compartida',
  template: \`<p>{{ pared().join(' ') }}</p>\`,
})
export class ParedCompartida {
  readonly pared = signal<number[]>([]);

  constructor() {
    // 24 ladrillos y, al final, cuál sigue.
    const memoria = new SharedArrayBuffer(25 * 4);
    const vista = new Int32Array(memoria);

    const pintores = [1, 2].map((quien) => {
      const pintor = new Worker(
        new URL('./con-turnos.worker', import.meta.url),
        { type: 'module' },
      );
      pintor.postMessage({ memoria, quien });
      return pintor;
    });

    // Nadie avisa cómo va: main mira la memoria.
    const id = setInterval(
      () => this.pared.set([...vista]),
      500,
    );

    inject(DestroyRef).onDestroy(() => {
      clearInterval(id);
      pintores.forEach((pintor) => pintor.terminate());
    });
  }
}`,
  },

  'sin-turnos.worker.js': 'same',

  'con-turnos.worker.js': 'same',

  'cabeceras.txt': {
    file: 'angular.json',
    note: 'Esto las pone en ng serve. En producción las tiene que mandar tu servidor.',
    code: `"serve": {
  "builder": "@angular/build:dev-server",
  "options": {
    "headers": {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp"
    }
  }
}`,
  },
};
