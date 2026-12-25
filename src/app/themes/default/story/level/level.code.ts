import { Snippet } from '../../../../core/domain/examples/code-flavor';
import { ScriptedScene } from '../story.levels';

/**
 * The code of each level: what has just happened in the scene, in the order it happened, told in
 * one line per piece by whoever does it. It comes in whole and still, when the play is over.
 */
export interface CodeStep extends Snippet {
  note: string;
  /** What runs later: it stays waiting for the answer. */
  waits?: boolean;
}

const prologue: readonly CodeStep[] = [
  {
    // The line that scares the most is explained here, the first time it shows up, and only here.
    note: 'Abro la puerta: arranca otro hilo.',
    file: 'main.js',
    code: `const worker = new Worker(
  // worker.js, el archivo de al lado
  new URL('./worker.js', import.meta.url),
  // así adentro se puede usar import
  { type: 'module' },
);`,
    angular: {
      file: 'foto.ts',
      code: `@Component({
  selector: 'app-foto',
  imports: [UnaFranja],
  template: \`
    <button (click)="arreglar()">
      Arreglar
    </button>
    @for (f of franjas(); track f.fila) {
      <app-franja [franja]="f" />
    }
  \`,
})
export class Foto {
  readonly foto = input.required<Blob>();
  readonly franjas = signal<Franja[]>([]);

  arreglar() {
    const worker = new Worker(
      // worker.ts, el archivo de al lado
      new URL('./worker', import.meta.url),
      // así adentro se puede usar import
      { type: 'module' },
    );`,
    },
  },
  {
    note: 'Le doy la foto: es un mensaje. Y sigo con lo mío.',
    file: 'main.js',
    code: `worker.postMessage(foto);`,
    angular: {
      file: 'foto.ts',
      code: `    worker.postMessage(this.foto());`,
    },
  },
  {
    note: 'Él la arregla en su hilo, y manda franja por franja.',
    file: 'worker.js',
    code: `addEventListener('message', ({ data }) => {
  for (const franja of cortar(data)) {
    postMessage(arreglar(franja));
  }
});`,
    angular: 'same',
  },
  {
    note: 'Cada franja que llega la pinto. Con la última, se va.',
    waits: true,
    file: 'main.js',
    code: `worker.onmessage = ({ data }) => {
  pintar(data);
  if (data.ultima) worker.terminate();
};`,
    angular: {
      file: 'foto.ts',
      code: `    worker.onmessage = ({ data }) => {
      this.franjas.update(
        (otras) => [...otras, data],
      );
      if (data.ultima) worker.terminate();
    };
  }
}`,
    },
  },
];

const counter: readonly CodeStep[] = [
  {
    note: 'Mi reloj: cada tic me pide un turno.',
    file: 'main.js',
    code: `setInterval(() => prenderLuz(mio), 500);`,
    angular: {
      file: 'relojes.ts',
      code: `type Canvas =
  ElementRef<HTMLCanvasElement>;

@Component({
  selector: 'app-relojes',
  template: \`
    <canvas #mio></canvas>
    <canvas #suyo></canvas>
  \`,
})
export class Relojes {
  readonly mio =
    viewChild.required<Canvas>('mio');
  readonly suyo =
    viewChild.required<Canvas>('suyo');

  readonly alIrse = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      this.miReloj(this.mio());
      this.suReloj(this.suyo());
    });
  }

  miReloj({ nativeElement }: Canvas) {
    const id = setInterval(
      () => prenderLuz(nativeElement),
      500,
    );
    this.alIrse.onDestroy(
      () => clearInterval(id),
    );
  }`,
    },
  },
  {
    note: 'Al worker le doy su canvas: desde ahí pinta él.',
    file: 'main.js',
    code: `const worker = new Worker(
  new URL('./worker.js', import.meta.url),
  { type: 'module' },
);
const canvas =
  suyo.transferControlToOffscreen();
worker.postMessage({ canvas }, [canvas]);`,
    angular: {
      file: 'relojes.ts',
      code: `  suReloj({ nativeElement }: Canvas) {
    const worker = new Worker(
      new URL('./worker', import.meta.url),
      { type: 'module' },
    );
    const canvas = nativeElement
      .transferControlToOffscreen();
    worker.postMessage(
      { canvas },
      [canvas],
    );
    this.alIrse.onDestroy(
      () => worker.terminate(),
    );
  }
}`,
    },
  },
  {
    note: 'El mismo reloj, en su hilo: no me espera.',
    file: 'worker.js',
    code: `addEventListener('message', ({ data }) => {
  const suyo = data.canvas;
  setInterval(() => prenderLuz(suyo), 500);
});`,
    angular: 'same',
  },
  {
    note: 'Pero la página no la ve: eso es solo mío.',
    file: 'worker.js',
    code: `document.title = 'Tic, tac';
// ReferenceError:
// document is not defined`,
    angular: 'same',
  },
];

const queue: readonly CodeStep[] = [
  {
    note: 'Cada toque espera su turno. La resta dice cuánto.',
    file: 'la-fila.js',
    code: `boton.addEventListener('click', (e) => {
  // e.timeStamp: la hora en que tocaste
  const ahora = performance.now();
  mostrar(ahora - e.timeStamp);
});`,
    angular: {
      file: 'la-fila.ts',
      code: `@Component({
  selector: 'app-la-fila',
  template: \`
    <button (click)="atender($event)">
      Tocame
    </button>
    <p>esperó {{ espera() }} ms</p>
  \`,
})
export class LaFila {
  readonly espera = signal(0);

  atender(e: MouseEvent) {
    // e.timeStamp: la hora en que tocaste
    const ahora = performance.now();
    this.espera.set(ahora - e.timeStamp);
  }
}`,
    },
  },
  {
    note: 'Mientras esto corre, no miro la bandeja.',
    file: 'la-fila.js',
    code: `const lista = arreglar(foto);`,
    angular: 'same',
  },
  {
    note: 'De a pedazos: entre uno y otro, miro la bandeja.',
    file: 'de-a-pedazos.js',
    code: `const pausa = () =>
  new Promise((r) => setTimeout(r));

async function arreglarDeAPoco(foto) {
  for (const pedazo of cortar(foto)) {
    pintar(arreglar(pedazo));
    await pausa(); // acá miro la bandeja
  }
}`,
    angular: {
      file: 'fotos.ts',
      code: `const pausa = () =>
  new Promise((r) => setTimeout(r));

@Injectable({ providedIn: 'root' })
export class Fotos {
  readonly listos = signal<Pedazo[]>([]);

  async arreglarDeAPoco(foto: Blob) {
    for (const pedazo of cortar(foto)) {
      const listo = arreglar(pedazo);
      this.listos.update(
        (otros) => [...otros, listo],
      );
      await pausa(); // acá miro la bandeja
    }
  }
}`,
    },
  },
  {
    note: 'Si no se puede cortar, a un worker: bandeja vacía.',
    file: 'main.js',
    code: `const worker = new Worker(
  new URL('./worker.js', import.meta.url),
  { type: 'module' },
);
// él hace nombres.sort(), de un tirón
worker.postMessage(nombres);
worker.onmessage = ({ data }) => {
  mostrar(data);
  worker.terminate();
};`,
    angular: {
      file: 'lista.ts',
      code: `@Injectable({ providedIn: 'root' })
export class Lista {
  readonly nombres = signal<string[]>([]);

  ordenar(nombres: string[]) {
    const worker = new Worker(
      new URL('./worker', import.meta.url),
      { type: 'module' },
    );
    // él hace nombres.sort(), de un tirón
    worker.postMessage(nombres);
    worker.onmessage = ({ data }) => {
      this.nombres.set(data);
      worker.terminate();
    };
  }
}`,
    },
  },
];

const fan: readonly CodeStep[] = [
  {
    note: 'El reloj lo muevo yo, cuadro por cuadro.',
    file: 'reloj.js',
    code: `let grados = 0;

function girar() {
  grados += 1.5;
  aguja.style.rotate = \`\${grados}deg\`;
  requestAnimationFrame(girar);
}
girar();`,
    angular: {
      file: 'reloj.ts',
      code: `@Component({
  selector: 'app-reloj',
  template: \`
    <i
      class="aguja"
      [style.rotate.deg]="grados()"
    ></i>
  \`,
})
export class Reloj {
  readonly grados = signal(0);

  constructor() {
    let id = 0;
    const girar = () => {
      this.grados.update((g) => g + 1.5);
      id = requestAnimationFrame(girar);
    };
    afterNextRender(girar);
    inject(DestroyRef).onDestroy(() =>
      cancelAnimationFrame(id),
    );
  }
}`,
    },
  },
  {
    note: 'El ventilador y la tira los muevo yo, con CSS.',
    file: 'pagina.css',
    code: `.ventilador {
  animation: girar 0.9s linear infinite;
}
@keyframes girar {
  to {
    transform: rotate(360deg);
  }
}

/* más alta que su caja: se desliza */
.tira {
  overflow-y: auto;
}`,
    angular: 'same',
  },
  {
    note: 'Y la caja, a un worker: no se frena nada.',
    file: 'main.js',
    code: `const worker = new Worker(
  new URL('./worker.js', import.meta.url),
  { type: 'module' },
);
worker.postMessage(foto);
worker.onmessage = ({ data }) => {
  mostrar(data);
  worker.terminate();
};`,
    angular: {
      file: 'fotos.ts',
      code: `@Injectable({ providedIn: 'root' })
export class Fotos {
  readonly lista =
    signal<Blob | null>(null);

  arreglar(foto: Blob) {
    const worker = new Worker(
      new URL('./worker', import.meta.url),
      { type: 'module' },
    );
    worker.postMessage(foto);
    worker.onmessage = ({ data }) => {
      this.lista.set(data);
      worker.terminate();
    };
  }
}`,
    },
  },
];

export const LEVEL_CODE: Readonly<Record<ScriptedScene, readonly CodeStep[]>> = {
  prologue,
  counter,
  queue,
  fan,
};
