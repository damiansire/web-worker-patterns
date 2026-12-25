import { InAngular } from '../code-flavor';
import { PRIMES_FILE_ANGULAR } from './count-primes.snippet';

/** The code of `degradation.snippets.ts`, file by file, as it reads in Angular. */
export const DEGRADATION_ANGULAR: Record<string, InAngular> = {
  'main.js': {
    file: 'cuantos-primos.ts',
    note: 'El componente le pide la cuenta a un servicio y no se entera de cuál de los dos la hizo.',
    code: `import { Component, inject, signal } from '@angular/core';
import { ContadorDePrimos } from './contador-de-primos';

@Component({
  selector: 'app-cuantos-primos',
  template: \`
    <button (click)="contar()">Contar</button>
    <p>{{ total() }}</p>
  \`,
})
export class CuantosPrimos {
  private readonly contador = inject(ContadorDePrimos);
  readonly total = signal(0);

  async contar() {
    this.total.set(await this.contador.contar(5_000_000));
  }
}`,
  },

  'plan-b.js': {
    file: 'contador-de-primos.ts',
    note: 'También sirve con SSR: en el servidor puede no haber Worker.',
    code: `import { Injectable } from '@angular/core';
import { contarPrimos } from './primos';

@Injectable({ providedIn: 'root' })
export class ContadorDePrimos {
  async contar(hasta: number): Promise<number> {
    if (typeof Worker !== 'undefined') {
      try {
        return await this.contarEnWorker(hasta);
      } catch {
        // Hay workers, pero este no anduvo.
      }
    }
    // Plan B: la misma cuenta, aunque ocupe a main.
    return contarPrimos(hasta);
  }

  private contarEnWorker(hasta: number) {
    return new Promise<number>((listo, fallo) => {
      const worker = new Worker(
        new URL('./primos.worker', import.meta.url),
        { type: 'module' },
      );
      worker.onmessage = ({ data }) => {
        worker.terminate();
        listo(data);
      };
      worker.onerror = () => {
        worker.terminate();
        fallo();
      };
      worker.postMessage(hasta);
    });
  }
}`,
  },

  'primos.worker.js': 'same',

  'primos.js': PRIMES_FILE_ANGULAR,
};
