import { InAngular } from '../code-flavor';

/** The code of `shared-memory.snippets.ts`, file by file, as it reads in Angular. */
export const SHARED_MEMORY_ANGULAR: Record<string, InAngular> = {
  'en-main.js': {
    file: 'memoria-compartida.ts',
    note: 'Un signal no se entera de lo que cambia en esa memoria: hay que leerla y pasárselo.',
    code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-memoria-compartida',
  template: \`<p>{{ valor() }}</p>\`,
})
export class MemoriaCompartida {
  readonly valor = signal(0);
  private readonly worker = new Worker(
    new URL('./contador.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    const memoria = new SharedArrayBuffer(4); // 4 bytes: un número
    const vista = new Int32Array(memoria);
    this.worker.postMessage({ command: 'start', memoria });

    // Nadie manda un mensaje: main lee cada 30 ms.
    const id = setInterval(() => this.valor.set(Atomics.load(vista, 0)), 30);

    inject(DestroyRef).onDestroy(() => {
      clearInterval(id);
      this.worker.terminate();
    });
  }
}`,
  },

  'contador.worker.js': 'same',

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
