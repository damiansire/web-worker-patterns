import { InAngular } from '../code-flavor';

/** The code of `shared-worker.snippets.ts`, file by file, as it reads in Angular. */
export const SHARED_WORKER_ANGULAR: Record<string, InAngular> = {
  'shared-counter.worker.js': 'same',

  'conectar.js': {
    file: 'contador-compartido.ts',
    note: 'Va en un servicio: un puerto por pestaña, y todos los componentes leen el mismo signal.',
    code: `import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ContadorCompartido {
  readonly total = signal(0);
  private readonly worker = new SharedWorker(
    new URL('./shared-counter.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    this.worker.port.onmessage = ({ data }) => this.total.set(data.count);
  }

  sumar() {
    this.worker.port.postMessage({ type: 'inc' });
  }
}

// En cualquier componente:
//   readonly contador = inject(ContadorCompartido);
//   {{ contador.total() }}`,
  },
};
