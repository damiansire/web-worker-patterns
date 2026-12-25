import { InAngular } from '../code-flavor';
import { PRIMES_FILE_ANGULAR } from './count-primes.snippet';

/** The code of `primes.snippets.ts`, file by file, as it reads in Angular. */
export const PRIMES_ANGULAR: Record<string, InAngular> = {
  'en-un-worker.js': {
    file: 'primos-en-worker.ts',
    note: 'Mientras el worker cuenta, el componente puede mostrar «contando…»: main está libre para pintarlo.',
    code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-primos-en-worker',
  template: \`
    <button (click)="contar()" [disabled]="contando()">
      Contar
    </button>
    <p>{{ contando() ? 'contando…' : total() }}</p>
  \`,
})
export class PrimosEnWorker {
  readonly total = signal(0);
  readonly contando = signal(false);
  private readonly worker = new Worker(
    new URL('./primos.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    this.worker.onmessage = ({ data }) => {
      this.total.set(data);
      this.contando.set(false);
    };
    inject(DestroyRef).onDestroy(() =>
      this.worker.terminate(),
    );
  }

  contar() {
    this.contando.set(true);
    this.worker.postMessage(5_000_000);
  }
}`,
  },

  'en-main.js': {
    file: 'primos-en-main.ts',
    note: 'Los signals no evitan que se trabe: Angular también corre en main.',
    code: `import { Component, signal } from '@angular/core';
import { contarPrimos } from './primos';

@Component({
  selector: 'app-primos-en-main',
  template: \`
    <button (click)="contar()">Contar</button>
    <p>{{ total() }}</p>
  \`,
})
export class PrimosEnMain {
  readonly total = signal(0);

  contar() {
    // Acá se traba todo, Angular incluido.
    this.total.set(contarPrimos(5_000_000));
  }
}`,
  },

  'primos.worker.js': 'same',

  'primos.js': PRIMES_FILE_ANGULAR,
};
