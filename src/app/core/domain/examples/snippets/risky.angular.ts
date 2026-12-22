import { InAngular } from '../code-flavor';

/** The code of `risky.snippets.ts`, file by file, as it reads in Angular. */
export const RISKY_ANGULAR: Record<string, InAngular> = {
  'risky.worker.js': 'same',

  'en-main.js': {
    file: 'lector-json.ts',
    note: 'El resultado y el error van a dos signals, y la plantilla muestra el que haya.',
    code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-lector-json',
  template: \`
    <button (click)="leer('{roto')">Leer un JSON roto</button>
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
    new URL('./risky.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    this.worker.onmessage = ({ data }) => this.claves.set(data.keys);
    this.worker.onerror = (e) => {
      e.preventDefault(); // ya lo manejamos
      this.error.set(e.message ?? 'el worker no cargó');
    };
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  leer(json: string) {
    this.error.set('');
    this.worker.postMessage({ id: 1, json });
  }
}`,
  },

  'atrapar-adentro.worker.js': 'same',
};
