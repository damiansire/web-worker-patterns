import { InAngular } from '../code-flavor';

/** The code of `risky.snippets.ts`, file by file, as it reads in Angular. */
export const RISKY_ANGULAR: Record<string, InAngular> = {
  'en-main.js': {
    file: 'lector-json.ts',
    note: 'El resultado y el error van a dos signals, y la plantilla muestra el que haya.',
    code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-lector-json',
  template: \`
    <button (click)="leer('{roto')">Romperlo</button>
    @if (error()) {
      <p role="alert">{{ error() }}</p>
    } @else {
      <p>{{ claves() }} claves</p>
    }
  \`,
})
export class LectorJson {
  readonly claves = signal(0);
  readonly error = signal('');
  private readonly worker = new Worker(
    new URL('./leer-json.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    this.worker.onmessage = ({ data }) =>
      this.claves.set(data);
    this.worker.onerror = (e) => {
      e.preventDefault(); // ya me ocupé
      this.error.set(e.message ?? 'no cargó');
    };
    inject(DestroyRef).onDestroy(() =>
      this.worker.terminate(),
    );
  }

  leer(json: string) {
    this.error.set('');
    this.worker.postMessage(json);
  }
}`,
  },

  'leer-json.worker.js': 'same',

  'atrapar-adentro.worker.js': 'same',
};
