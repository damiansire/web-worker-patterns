import { InAngular } from '../code-flavor';

/** The code of `echo.snippets.ts`, file by file, as it reads in Angular. */
export const ECHO_ANGULAR: Record<string, InAngular> = {
  'echo.worker.js': 'same',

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
    new URL('./echo.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    // El mensaje entra a un signal y la pantalla se actualiza sola.
    this.worker.onmessage = ({ data }) => this.respuesta.set(data.text);
    // Se va el componente, se cierra el hilo.
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  enviar(text: string) {
    this.worker.postMessage({ id: 1, text });
  }
}`,
  },

  'que-se-copia.js': {
    file: 'perfil.ts',
    note: 'Un signal es una función, y una función no se puede copiar: se manda su valor.',
    code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-perfil',
  template: \`<button (click)="guardar()">Guardar</button>\`,
})
export class Perfil {
  readonly usuario = signal({ name: 'Ada' });
  private readonly worker = new Worker(
    new URL('./echo.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  guardar() {
    // Con los paréntesis viaja el valor, que se copia sin problema.
    this.worker.postMessage({ user: this.usuario() });

    // Sin los paréntesis viaja el signal, y tira DataCloneError:
    // this.worker.postMessage({ user: this.usuario });
  }
}`,
  },
};
