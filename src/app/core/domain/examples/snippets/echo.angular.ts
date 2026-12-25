import { InAngular } from '../code-flavor';

/** The code of `echo.snippets.ts`, file by file, as it reads in Angular. */
export const ECHO_ANGULAR: Record<string, InAngular> = {
  'enviar-recibir.js': {
    file: 'eco.ts',
    note: 'El componente crea el worker, guarda la respuesta en un signal y cierra el hilo al destruirse.',
    code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-eco',
  template: \`
    <button (click)="enviar('hola')">Enviar</button>
    <p>{{ respuesta() }}</p>
  \`,
})
export class Eco {
  readonly respuesta = signal('');
  private readonly worker = new Worker(
    new URL('./eco.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    // Entra a un signal y la pantalla cambia sola.
    this.worker.onmessage = ({ data }) =>
      this.respuesta.set(data);
    // Se va el componente, se cierra el hilo.
    inject(DestroyRef).onDestroy(() =>
      this.worker.terminate(),
    );
  }

  enviar(texto: string) {
    this.worker.postMessage(texto);
  }
}`,
  },

  'eco.worker.js': 'same',

  'que-se-copia.js': {
    file: 'perfil.ts',
    note: 'Un signal es una función, y una función no se puede copiar: se manda su valor.',
    code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-perfil',
  template: \`
    <button (click)="guardar()">Guardar</button>
  \`,
})
export class Perfil {
  readonly nombre = signal('ada');
  private readonly worker = new Worker(
    new URL('./eco.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    inject(DestroyRef).onDestroy(() =>
      this.worker.terminate(),
    );
  }

  guardar() {
    // Con los paréntesis viaja el valor.
    this.worker.postMessage(this.nombre());

    // Sin ellos viaja el signal: DataCloneError.
    // this.worker.postMessage(this.nombre);
  }
}`,
  },
};
