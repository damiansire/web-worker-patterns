import { InAngular } from '../code-flavor';

/** The code of `lifecycle.snippets.ts`, file by file, as it reads in Angular. */
export const LIFECYCLE_ANGULAR: Record<string, InAngular> = {
  'lifecycle.worker.js': 'same',

  'empezar.js': {
    file: 'tarea.ts',
    note: 'El avance es un signal: cada mensaje del worker mueve la barra.',
    code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-tarea',
  template: \`
    <button (click)="empezar()">Empezar</button>
    <progress max="10" [value]="paso()"></progress>
  \`,
})
export class Tarea {
  readonly paso = signal(0);
  private readonly worker = new Worker(
    new URL('./lifecycle.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    this.worker.onmessage = ({ data }) => this.paso.set(data.step);
    // Sin esto, el hilo seguiría vivo al salir de la pantalla.
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  empezar() {
    this.worker.postMessage({ command: 'start', steps: 10 });
  }
}`,
  },

  'terminar.js': {
    file: 'tarea-cancelable.ts',
    note: 'Para poder cancelar y volver a empezar, el worker se crea en cada intento.',
    code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-tarea-cancelable',
  template: \`
    <button (click)="empezar()">Empezar</button>
    <button (click)="cancelar()">Cancelar</button>
    <progress max="10" [value]="paso()"></progress>
  \`,
})
export class TareaCancelable {
  readonly paso = signal(0);
  private worker?: Worker;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancelar());
  }

  empezar() {
    this.cancelar(); // por si había otro corriendo
    this.worker = new Worker(
      new URL('./lifecycle.worker', import.meta.url),
      { type: 'module' },
    );
    this.worker.onmessage = ({ data }) => this.paso.set(data.step);
    this.worker.postMessage({ command: 'start', steps: 10 });
  }

  cancelar() {
    this.worker?.terminate();
    this.worker = undefined; // terminado no se vuelve a usar
  }
}`,
  },
};
