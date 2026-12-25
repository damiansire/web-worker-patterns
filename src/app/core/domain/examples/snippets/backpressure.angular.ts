import { InAngular } from '../code-flavor';
import { PRIMES_WORKER_ANGULAR } from './count-primes.snippet';

/** The code of `backpressure.snippets.ts`, file by file, as it reads in Angular. */
export const BACKPRESSURE_ANGULAR: Record<string, InAngular> = {
  'todo-junto.js': {
    file: 'todo-junto.ts',
    note: 'Pasa igual en Angular: nada frena a postMessage.',
    code: `import { DestroyRef, inject, Injectable, signal } from '@angular/core';

@Injectable()
export class TodoJunto {
  readonly hechos = signal(0);
  private readonly worker = new Worker(
    new URL('./primos.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    this.worker.onmessage = () => this.hechos.update((n) => n + 1);
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  /** Cada pedido dice hasta dónde contar primos. */
  pedir(pedidos: number[]) {
    // De golpe: hace uno y los demás esperan.
    for (const hasta of pedidos) this.worker.postMessage(hasta);
  }
}`,
  },

  'de-a-poco.js': {
    file: 'de-a-poco.ts',
    note: 'Lo que falta es un signal: se puede mostrar, y vaciarlo cancela lo que no salió.',
    code: `import { DestroyRef, inject, Injectable, signal } from '@angular/core';

const MAXIMO = 3;

@Injectable()
export class DeAPoco {
  readonly faltan = signal<number[]>([]);
  private sinContestar = 0;
  private readonly worker = new Worker(
    new URL('./primos.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    this.worker.onmessage = () => {
      this.sinContestar--;
      this.mandar(); // contestó uno: va otro
    };
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }

  pedir(pedidos: number[]) {
    this.faltan.update((faltan) => [...faltan, ...pedidos]);
    this.mandar();
  }

  /** Lo que falta lo tiene main: va primero. */
  pedirUrgente(hasta: number) {
    this.faltan.update((faltan) => [hasta, ...faltan]);
    this.mandar();
  }

  private mandar() {
    while (this.sinContestar < MAXIMO && this.faltan().length > 0) {
      const [hasta, ...resto] = this.faltan();
      this.faltan.set(resto);
      this.worker.postMessage(hasta);
      this.sinContestar++;
    }
  }
}`,
  },

  'primos.worker.js': PRIMES_WORKER_ANGULAR,
};
