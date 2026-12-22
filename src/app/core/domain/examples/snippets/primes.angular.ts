import { InAngular } from '../code-flavor';

/** The code of `primes.snippets.ts`, file by file, as it reads in Angular. */
export const PRIMES_ANGULAR: Record<string, InAngular> = {
  'primes.worker.js': 'same',

  'en-un-worker.js': {
    file: 'primos.ts',
    note: 'Mientras el worker cuenta, el componente puede mostrar «contando…»: main está libre para pintarlo.',
    code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-primos',
  template: \`
    <button (click)="contar()" [disabled]="contando()">Contar</button>
    <p>{{ contando() ? 'contando…' : total() + ' primos' }}</p>
  \`,
})
export class Primos {
  readonly total = signal(0);
  readonly contando = signal(false);
  private readonly worker = new Worker(
    new URL('./primes.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    this.worker.onmessage = ({ data }) => {
      this.total.set(data.count);
      this.contando.set(false);
    };
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  contar() {
    this.contando.set(true);
    this.worker.postMessage({ command: 'compute', limit: 500_000 });
  }
}`,
  },

  'en-main.js': {
    file: 'primos-en-main.ts',
    note: 'Los signals no evitan el congelamiento: Angular también corre en main.',
    code: `import { Component, signal } from '@angular/core';
import { countPrimesUpTo } from './primes';

@Component({
  selector: 'app-primos-en-main',
  template: \`
    <button (click)="contar()">Contar</button>
    <p>{{ total() }} primos</p>
  \`,
})
export class PrimosEnMain {
  readonly total = signal(0);

  contar() {
    // Acá se congela todo, Angular incluido.
    this.total.set(countPrimesUpTo(500_000));
  }
}`,
  },
};
