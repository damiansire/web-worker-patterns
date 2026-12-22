import { InAngular } from '../code-flavor';

/** The code of `backpressure.snippets.ts`, file by file, as it reads in Angular. */
export const BACKPRESSURE_ANGULAR: Record<string, InAngular> = {
  'todo-junto.js': {
    file: 'todo-junto.ts',
    note: 'Pasa igual en Angular: nada frena a postMessage.',
    code: `import { DestroyRef, inject, Injectable } from '@angular/core';

@Injectable()
export class TodoJunto {
  private readonly worker = new Worker(
    new URL('./primes.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  procesar(tareas: number[]) {
    // 40 mensajes de golpe: 39 quedan esperando en el worker.
    for (const limit of tareas) {
      this.worker.postMessage({ command: 'compute', limit });
    }
  }
}`,
  },

  'de-a-poco.js': {
    file: 'de-a-poco.ts',
    note: 'Lo pendiente es un signal: se puede mostrar, y vaciarlo cancela lo que falta.',
    code: `import { DestroyRef, inject, Injectable, signal } from '@angular/core';

const MAXIMO = 3;

@Injectable()
export class DeAPoco {
  readonly pendientes = signal<number[]>([]);
  private mandadas = 0;
  private readonly worker = new Worker(
    new URL('./primes.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    this.worker.onmessage = () => {
      this.mandadas--;
      this.mandar(); // llegó una respuesta: sale la próxima
    };
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  procesar(tareas: number[]) {
    this.pendientes.set(tareas);
    this.mandar();
  }

  cancelar() {
    this.pendientes.set([]);
  }

  private mandar() {
    while (this.mandadas < MAXIMO && this.pendientes().length) {
      const [limit, ...resto] = this.pendientes();
      this.pendientes.set(resto);
      this.worker.postMessage({ command: 'compute', limit });
      this.mandadas++;
    }
  }
}`,
  },
};
