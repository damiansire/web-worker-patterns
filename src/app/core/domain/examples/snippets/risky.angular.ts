import { InAngular } from '../code-flavor';

/** The code of `risky.snippets.ts`, file by file, as it reads in Angular. */
export const RISKY_ANGULAR: Record<string, InAngular> = {
  'en-main.js': {
    file: 'cajas.ts',
    note: 'Lo último que se supo va a una signal. Al irse el componente, se van el reloj y el worker.',
    code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-cajas',
  template: \`
    @for (caja of cajas; track caja) {
      <button (click)="mandar(caja)">{{ caja }}</button>
    }
    <p aria-live="polite">{{ noticia() }}</p>
  \`,
})
export class Cajas {
  readonly cajas = [
    '{"hasta": 2000000000}',
    '{"hasta', // está cortada
    '{"hasta": -1}', // no termina nunca
  ];
  readonly noticia = signal('');
  private reloj = 0;
  private worker = this.contratar();

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.reloj);
      this.worker.terminate();
    });
  }

  mandar(caja: string) {
    this.worker.postMessage(caja);
    this.esperar();
  }

  private contratar(): Worker {
    const nuevo = new Worker(
      new URL('./cajas.worker', import.meta.url),
      { type: 'module' },
    );
    nuevo.onmessage = ({ data }) => {
      this.noticia.set(data);
      // Avisó que sigue: el reloj vuelve a cero.
      if (data === 'mitad') this.esperar();
      else clearTimeout(this.reloj);
    };
    // Falló, y nadie lo atrapó adentro del worker.
    nuevo.onerror = (e) => {
      e.preventDefault(); // ya me ocupé
      clearTimeout(this.reloj);
      this.noticia.set(e.message ?? 'no cargó');
    };
    return nuevo;
  }

  // 2,5 s sin noticias: lo despido y llamo a otro.
  private esperar() {
    clearTimeout(this.reloj);
    this.reloj = window.setTimeout(() => {
      this.worker.terminate();
      this.worker = this.contratar();
      this.noticia.set('No contestó. Ya hay otro.');
    }, 2500);
  }
}`,
  },

  'cajas.worker.js': 'same',

  'atrapar-adentro.worker.js': 'same',
};
