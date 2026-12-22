import { InAngular } from '../code-flavor';

/** The code of `transfer.snippets.ts`, file by file, as it reads in Angular. */
export const TRANSFER_ANGULAR: Record<string, InAngular> = {
  'transferir.js': {
    file: 'editor-de-foto.ts',
    note: 'Si los datos están en un signal, después de transferirlos hay que vaciarlo: lo que guarda ya no sirve.',
    code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-editor-de-foto',
  template: \`<button (click)="procesar()">Procesar</button>\`,
})
export class EditorDeFoto {
  readonly foto = signal<ArrayBuffer | null>(new ArrayBuffer(64 * 1024 * 1024));
  private readonly worker = new Worker(
    new URL('./transfer.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    // El worker la devuelve también sin copiar.
    this.worker.onmessage = ({ data }) => this.foto.set(data.buffer);
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  procesar() {
    const buf = this.foto();
    if (!buf) return; // todavía la tiene el worker
    this.worker.postMessage({ buf, mode: 'transfer' }, [buf]);
    this.foto.set(null); // ya no es nuestra: quedó en 0 bytes
  }
}`,
  },

  'copiar.js': {
    file: 'editor-con-copia.ts',
    note: 'Copiando, el signal sigue sirviendo: main se queda con su original.',
    code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-editor-con-copia',
  template: \`<button (click)="procesar()">Procesar</button>\`,
})
export class EditorConCopia {
  readonly foto = signal(new ArrayBuffer(64 * 1024 * 1024));
  private readonly worker = new Worker(
    new URL('./transfer.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  procesar() {
    // Viaja una copia: la foto sigue entera en el signal.
    this.worker.postMessage({ buf: this.foto(), mode: 'clone' });
  }
}`,
  },

  'transfer.worker.js': 'same',
};
