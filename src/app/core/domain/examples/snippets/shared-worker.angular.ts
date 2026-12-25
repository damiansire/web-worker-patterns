import { InAngular } from '../code-flavor';
import { SHARED_WORKER_SNIPPETS } from './shared-worker.snippets';
import { typed } from './typed';

/** The code of `shared-worker.snippets.ts`, file by file, as it reads in Angular. */
export const SHARED_WORKER_ANGULAR: Record<string, InAngular> = {
  'conectar.js': {
    file: 'contador-compartido.ts',
    note: 'Va en un servicio: un puerto por pestaña, y todos los componentes leen el mismo signal.',
    code: `import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ContadorCompartido {
  readonly total = signal(0);
  private readonly worker = new SharedWorker(
    new URL('./contador.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    this.worker.port.onmessage = ({ data }) =>
      this.total.set(data);
  }

  sumar() {
    this.worker.port.postMessage('sumar');
  }
}

// En cualquier componente:
//   readonly contador = inject(ContadorCompartido);
//   {{ contador.total() }}`,
  },

  'contador.worker.js': typed('contador.worker.js', SHARED_WORKER_SNIPPETS['contador.worker.js'], {
    'puertos = []': 'puertos: MessagePort[] = []',
    'e.ports[0]': '(e as MessageEvent).ports[0]',
  }),
};
