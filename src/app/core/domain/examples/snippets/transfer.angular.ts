import { InAngular } from '../code-flavor';

/** The code of `transfer.snippets.ts`, file by file, as it reads in Angular. */
export const TRANSFER_ANGULAR: Record<string, InAngular> = {
  'en-main.js': {
    file: 'mandar-foto.ts',
    note: 'Si los datos están en un signal, después de darlos hay que vaciarlo: lo que guarda ya no sirve.',
    code: `import { Component, DestroyRef, inject, signal } from '@angular/core';
import { juntar, traerCositas, traerFoto } from './datos';

@Component({
  selector: 'app-mandar-foto',
  template: \`
    <button (click)="darCositas()">Dar las cositas</button>
    @if (foto(); as foto) {
      <button (click)="copiar(foto)">Copiar la foto</button>
      <button (click)="dar(foto)">Darla</button>
    } @else {
      <p>La foto la tiene el worker.</p>
    }
  \`,
})
export class MandarFoto {
  private readonly cositas = traerCositas();
  readonly foto = signal<ArrayBuffer | null>(traerFoto());
  private readonly worker = new Worker(
    new URL('./transfer.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  darCositas() {
    // Sueltas no se pueden dar: en una caja, sí.
    const caja = juntar(this.cositas);
    this.worker.postMessage(caja, [caja]);
  }

  copiar(foto: ArrayBuffer) {
    // Viaja una copia: la foto sigue acá.
    this.worker.postMessage(foto);
  }

  dar(foto: ArrayBuffer) {
    this.worker.postMessage(foto, [foto]);
    this.foto.set(null); // quedó en 0 bytes
  }
}`,
  },

  'transfer.worker.js': 'same',
};
