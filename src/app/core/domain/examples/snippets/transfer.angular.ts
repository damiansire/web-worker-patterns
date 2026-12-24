import { InAngular } from '../code-flavor';

/** The code of `transfer.snippets.ts`, file by file, as it reads in Angular. */
export const TRANSFER_ANGULAR: Record<string, InAngular> = {
  'en-main.js': {
    file: 'mandar-foto.ts',
    note: 'Si los datos están en un signal, después de darlos hay que vaciarlo: lo que guarda ya no sirve.',
    code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-mandar-foto',
  template: \`
    @if (foto()) {
      <button (click)="copiar()">Copiarla</button>
      <button (click)="dar()">Darla</button>
    } @else {
      <p>Ahora la tiene el worker.</p>
    }
  \`,
})
export class MandarFoto {
  readonly foto = signal<ArrayBuffer | null>(new ArrayBuffer(64 * 1024 * 1024));
  private readonly worker = new Worker(
    new URL('./transfer.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  copiar() {
    // Viaja una copia: la foto sigue entera en el signal.
    this.worker.postMessage({ box: this.foto() });
  }

  dar() {
    const box = this.foto()!;
    this.worker.postMessage({ box }, [box]);
    this.foto.set(null); // ya no es nuestra: quedó en 0 bytes
  }
}`,
  },

  'transfer.worker.js': 'same',
};
