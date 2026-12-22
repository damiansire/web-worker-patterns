import { Snippet } from '../../../core/domain/examples/code-flavor';
import { EXAMPLES } from '../../../core/domain/examples/examples.registry';
import { afterNextPaint, busyBlock } from '../../../core/domain/thread-demo';
import { countPrimesUpTo } from '../../../core/domain/workers/primes.worker.logic';
import { ExampleLayoutController } from '../../../core/presentation/example-layout.controller';
import { Scene, Who } from './scene/scene';
import { Mood } from './story.music.logic';
import { ScriptedScene } from './story.levels';
import { QUEUE_CLICKS, TICK_TOUCHES } from './story.stars';
import { Lane, TaskKind } from './story.threads.logic';

/**
 * Qué pasa en cada nivel con escena. La escena (`scene/scene.ts`) solo actúa;
 * acá se decide qué corre dónde: el trabajo es real (un bucle que congela main
 * de verdad, un worker de verdad) y la escena lo muestra. Cada camino resuelve
 * cuando su animación terminó, con el texto que lo explica.
 *
 * Todo lo dice un personaje (main o el worker), en primera persona, como en un
 * juego: el diálogo muestra quién habla. El problema del nivel va aparte, en
 * grande, y las opciones se eligen en la escena, sobre quien haría el trabajo.
 *
 * Cada nivel cuenta además lo que hace cada hilo (`threads`, el panel "Hilos
 * del navegador") y arma su código de a poco (`code`): cada pedazo aparece
 * cuando pasa lo que hace, con una línea que lo explica.
 */

/** Una línea de diálogo y quién la dice. */
export interface Line {
  who: Who;
  text: string;
}

/** El problema del nivel: lo que hay que resolver y la pregunta. */
export interface Problem {
  what: string;
  ask: string;
}

export interface LevelPath {
  id: string;
  /** Corto: va en una etiqueta dentro de la escena. */
  label: string;
  /** Dónde se elige: sobre main, o en la puerta por donde entra el worker. */
  at: 'main' | 'door';
  /** Who that is, or what will happen: one short line below the label. */
  hint: string;
  /** El camino que aplica el patrón: etiqueta dorada. */
  primary?: boolean;
}

/** Un pedazo del código del nivel: aparece cuando pasa lo que hace. */
export interface CodeStep extends Snippet {
  id: string;
  /** Qué hace, en una o dos frases, para quien lo ve por primera vez. */
  note: string;
}

/** Lo que el nivel le cuenta al panel "Hilos del navegador". */
export interface LevelThreads {
  /** Empieza un trabajo largo en un hilo. Devuelve cómo terminarlo. */
  work(lane: Lane, label: string): () => void;
  /** Una tarea corta en un hilo (un tic, un mensaje que llega). */
  blip(lane: Lane, kind: TaskKind, label?: string): void;
  /** Algo entra a la fila de main a la hora `arrived` (de `performance.now()`). Devuelve su id. */
  enqueue(kind: TaskKind, arrived: number): number;
  /** Main saca de la fila lo que entró con ese id y lo atiende (ahora, o a la hora `at`). */
  take(id: number, label: string, at?: number): void;
}

export interface LevelContext {
  scene: Scene;
  ctl: ExampleLayoutController;
  /** El escenario: para escuchar los toques del nivel que los necesita. */
  stage: HTMLElement;
  /** Cambia la línea de diálogo mientras el camino corre (por defecto la dice main). */
  narrate(text: string, who?: Who): void;
  /** Un worker propio del nivel: se termina si se sale a mitad de camino. */
  own<T extends { terminate(): void }>(worker: T): T;
  /** Cambia la música según lo que pasa (no hace nada en niveles sin sonido). */
  music(mood: Mood): void;
  threads: LevelThreads;
  /** Muestra un pedazo del código (por su id), en su lugar dentro del orden del guion. */
  code(stepId: string): void;
  /**
   * Empieza a contar lo que la persona le hace a main desde ahora: tocarlo
   * (`poke`) o levantarlo (`lift`). Devuelve cómo leer la cuenta. Con eso se
   * miden los retos: si main responde mientras el worker trabaja, está vivo.
   */
  touches(kind?: 'poke' | 'lift'): () => number;
}

export interface PathResult {
  caption: Line;
  /** Si el camino cuenta como recorrido (un intento vacío no cuenta). */
  completed: boolean;
  /** Si en este intento se cumplió el reto del nivel (`GOALS` en `story.stars.ts`). */
  challenge?: boolean;
}

export interface LevelScript {
  /** La situación, en una línea. */
  intro: Line;
  problem: Problem;
  paths: LevelPath[];
  /** Lo que queda al superar el nivel. */
  lesson: string;
  /** Si el nivel tiene música y efectos de sonido. */
  sound?: boolean;
  /** El código del nivel, en el orden en que se lee; cada pedazo aparece cuando pasa. */
  code: CodeStep[];
  /** Lo que mueve el compositor en este nivel: suma su carril al panel de hilos. */
  compositor?: string;
  /** Prepara la escena (tablero, objetos). Devuelve cómo desarmarla. */
  setup?(ctx: LevelContext): (() => void) | void;
  run(pathId: string, ctx: LevelContext): Promise<PathResult>;
}

const fmt = (n: number) => n.toLocaleString('es');
const secs = (ms: number) => (ms / 1000).toLocaleString('es', { maximumFractionDigits: 1 });
const nextPaint = () => new Promise<void>((resolve) => afterNextPaint(resolve));
/**
 * Antes de congelar main: dos cuadros, para que la barra del trabajo largo ya
 * esté pintada y el compositor la esté animando cuando main se traba.
 */
const settle = async () => {
  await nextPaint();
  await nextPaint();
};
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const main = (text: string): Line => ({ who: 'main', text });
const worker = (text: string): Line => ({ who: 'worker', text });

/** Espera a que se cumpla una condición sobre los signals (con tope, para no colgarse). */
export async function until(ready: () => boolean, timeoutMs = 30_000, stepMs = 50): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (!ready() && Date.now() < end) await wait(stepMs);
}

const FREEZE: readonly [string, string] = ['trabajo largo', '2,5 s'];
/** The same job, as the threads panel names it. */
const FREEZE_BAR = 'trabajo largo · 2,5 s';
const FREEZE_MS = 2500;
/** How often the clock of "Tic, tac" has to tick. */
const TICK_MS = 500;
/** Por debajo de esto el atraso no se informa (el navegador no dio la hora real del toque). */
const LATE_MIN_MS = 150;

/** El ejemplo del prólogo: pasarle a un worker el conteo de primos (su worker y su código). */
export const PRIMES_EXAMPLE = '04-offloading-computation';

// ── Prólogo: el mismo cálculo, en main o en un worker ──
const PRIMES = 5_000_000;
const prologue: LevelScript = {
  intro: main(
    '¡Hola! Soy main, el hilo principal: hago malabares con cada clic, el scroll y las animaciones de la página. Tocame o arrastrame.',
  ),
  problem: {
    what: `Hay que contar los números primos hasta ${fmt(PRIMES)}`,
    ask: '¿Quién hace la cuenta: main o un worker?',
  },
  paths: [
    { id: 'main', label: 'Main', at: 'main', hint: 'el hilo que mueve toda la página' },
    {
      id: 'worker',
      label: 'Un worker',
      at: 'door',
      hint: 'otro hilo, que trabaja aparte y avisa al terminar',
      primary: true,
    },
  ],
  lesson:
    'Todo lo que hace la página pasa por main. Si le das un trabajo largo, se congela entera. Un worker es otro hilo: hace el trabajo pesado y main sigue atendiendo.',
  sound: true,
  code: [
    {
      id: 'main',
      file: 'en-main.js',
      note: 'Si main hace la cuenta, nadie más usa su hilo hasta que termine: ni clics, ni scroll, ni animaciones.',
      code: `// Corre en main: la página se congela
// hasta que termina.
const total = contarPrimos(5_000_000);
mostrar(total);`,
      angular: {
        file: 'primos-en-main.ts',
        note: 'Angular también corre en main: con signals y todo, la página se congela igual.',
        code: `@Component({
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
    this.total.set(contarPrimos(5_000_000));
  }
}`,
      },
    },
    {
      id: 'create',
      file: 'main.js',
      note: 'new Worker arranca otro hilo, con su propio archivo. Desde acá, main y el worker corren a la vez.',
      code: `const worker = new Worker(
  new URL('./primos.worker.js', import.meta.url),
  { type: 'module' },
);`,
      angular: {
        file: 'primos.ts',
        note: 'El componente crea el worker y guarda la respuesta en un signal: cuando llega, la pantalla cambia sola.',
        code: `@Component({
  selector: 'app-primos',
  template: \`
    <button (click)="contar()">Contar</button>
    <p>{{ total() }} primos</p>
  \`,
})
export class Primos {
  readonly total = signal(0);
  private readonly worker = new Worker(
    new URL('./primos.worker', import.meta.url),
    { type: 'module' },
  );`,
      },
    },
    {
      id: 'receive',
      file: 'main.js',
      note: 'La respuesta le llega a main como un mensaje: una tarea más de su fila, que atiende enseguida porque está libre.',
      code: `worker.onmessage = ({ data }) => {
  mostrar(data.count);
  worker.terminate(); // listo: se cierra
};`,
      angular: {
        file: 'primos.ts',
        note: 'La respuesta va al signal. DestroyRef avisa cuando se va el componente: ahí se cierra el hilo.',
        code: `  constructor() {
    this.worker.onmessage = ({ data }) =>
      this.total.set(data.count);

    inject(DestroyRef).onDestroy(() =>
      this.worker.terminate(),
    );
  }`,
      },
    },
    {
      id: 'send',
      file: 'main.js',
      note: 'postMessage le pasa el trabajo al worker (el dato viaja copiado) y main vuelve a lo suyo al instante.',
      code: `worker.postMessage({
  command: 'compute',
  limit: 5_000_000,
});`,
      angular: {
        file: 'primos.ts',
        note: 'El botón solo manda un mensaje: main vuelve a lo suyo al instante.',
        code: `  contar() {
    this.worker.postMessage({
      command: 'compute',
      limit: 5_000_000,
    });
  }
}`,
      },
    },
    {
      id: 'work',
      file: 'primos.worker.js',
      note: 'Del otro lado, el worker escucha el mensaje, hace la cuenta en su hilo y contesta con otro postMessage.',
      code: `addEventListener('message', ({ data }) => {
  // Lo pesado, en su propio hilo.
  const count = contarPrimos(data.limit);
  postMessage({ type: 'result', count });
});`,
      angular: 'same',
    },
  ],
  async run(pathId, { scene, narrate, own, music, threads, code, touches }) {
    if (pathId === 'main') {
      // La música la lleva main: cuando se congela, se corta con él.
      music('main');
      code('main');
      narrate('Ya tengo las manos ocupadas… ¡y me cae el cálculo encima!');
      await scene.dropOnMain();
      const done = threads.work('main', 'contar primos');
      await settle();
      const t0 = performance.now();
      const count = countPrimesUpTo(PRIMES); // acá se congela todo
      const ms = Math.round(performance.now() - t0);
      done();
      await scene.thaw();
      return {
        caption: main(
          `Conté ${fmt(count)} primos, pero la página quedó congelada ${fmt(ms)} ms, esta escena incluida: mirá el reloj y el pulso. Probá con un worker.`,
        ),
        completed: true,
      };
    }
    const factory = EXAMPLES.find((e) => e.id === PRIMES_EXAMPLE)?.workerFactory;
    if (!factory) return { caption: main('No hay worker para este cálculo.'), completed: false };
    narrate('¡Dejámelo a mí! Me lo llevo a mi propio hilo.', 'worker');
    // Otro hilo, otra voz: el worker toca a la par y main no pierde el ritmo.
    music('worker');
    code('create');
    await scene.handToWorker();
    narrate('El worker calcula en otro hilo y yo sigo con mis malabares. Tocame mientras tanto.');
    code('send');
    code('work');
    const touched = touches();
    const t0 = performance.now();
    const primes = own(factory());
    const done = threads.work('worker', 'contar primos');
    const result = await new Promise<{ count: number } | { error: string }>((resolve) => {
      primes.onmessage = ({ data }: MessageEvent<{ type?: string; count?: number }>) => {
        if (data?.type === 'result') resolve({ count: data.count ?? 0 });
      };
      primes.onerror = (event) => {
        event.preventDefault();
        resolve({ error: event.message || 'error desconocido' });
      };
      primes.postMessage({ command: 'compute', limit: PRIMES });
    });
    primes.terminate();
    done();
    // El reto: main contestó un toque mientras el worker calculaba.
    const challenge = touched() > 0;
    if ('error' in result) {
      await scene.fumble();
      return { caption: worker(`Uy, fallé: ${result.error}.`), completed: false };
    }
    const ms = Math.round(performance.now() - t0);
    threads.blip('main', 'message');
    code('receive');
    await scene.deliver(`${fmt(result.count)} primos`);
    return {
      caption: worker(
        `¡Listo! ${fmt(result.count)} primos en ${fmt(ms)} ms, y main no soltó nada. Eso es un Web Worker.`,
      ),
      completed: true,
      challenge,
    };
  },
};

// ── 01 · Tic, tac: setInterval corre en el hilo que lo creó ──
const counter: LevelScript = {
  intro: main(
    'Tengo que marcar un tic cada medio segundo con setInterval. Cinco tics y listo. Fácil… si nadie me interrumpe.',
  ),
  problem: {
    what: 'Hay que marcar cinco tics, uno cada medio segundo',
    ask: '¿Quién marca los tics: main o un worker?',
  },
  paths: [
    { id: 'main', label: 'Main', at: 'main', hint: 'justo le cae un trabajo de 2,5 segundos' },
    {
      id: 'worker',
      label: 'Un worker',
      at: 'door',
      hint: 'otro hilo, con su propio reloj',
      primary: true,
    },
  ],
  lesson:
    'setInterval no es otro hilo: sus tics corren en el hilo que lo creó. Si ese hilo se congela, espera un solo tic y los demás se pierden. En un worker, el reloj sigue aunque main esté ocupado.',
  code: [
    {
      id: 'interval',
      file: 'en-main.js',
      note: 'setInterval no crea otro hilo: le pide al navegador que, cada 500 ms, ponga un tic en la fila de main.',
      code: `let tics = 0;
// Cada tic es una tarea de main.
setInterval(() => mostrar(++tics), 500);`,
      angular: {
        file: 'reloj-en-main.ts',
        note: 'El mismo setInterval, adentro del componente. DestroyRef lo apaga cuando el componente se va.',
        code: `@Component({
  selector: 'app-reloj-en-main',
  template: \`
    <p>{{ tics() }} tics</p>
    <button (click)="congelar()">Congelar</button>
  \`,
})
export class RelojEnMain {
  readonly tics = signal(0);

  constructor() {
    // Cada tic es una tarea de main.
    const id = setInterval(() => {
      this.tics.update((n) => n + 1);
    }, 500);
    inject(DestroyRef).onDestroy(() =>
      clearInterval(id),
    );
  }`,
      },
    },
    {
      id: 'block',
      file: 'en-main.js',
      note: 'Si main está congelado, el tic vence pero no corre: espera en la fila hasta que main se suelte. Y espera uno solo: los demás se pierden.',
      code: `bloquearMain(2500); // 2,5 s sin tics`,
      angular: {
        file: 'reloj-en-main.ts',
        code: `  congelar() {
    bloquearMain(2500); // 2,5 s sin tics
  }
}`,
      },
    },
    {
      id: 'create',
      file: 'main.js',
      note: 'El worker trae su propio reloj: corre en otro hilo y no depende de que main esté libre.',
      code: `const worker = new Worker(
  new URL('./reloj.worker.js', import.meta.url),
  { type: 'module' },
);`,
      angular: {
        file: 'reloj.ts',
        note: 'El componente crea el worker, que trae su propio reloj: no depende de que main esté libre.',
        code: `@Component({
  selector: 'app-reloj',
  template: \`<p>{{ tics() }} tics</p>\`,
})
export class Reloj {
  readonly tics = signal(0);
  private readonly worker = new Worker(
    new URL('./reloj.worker', import.meta.url),
    { type: 'module' },
  );`,
      },
    },
    {
      id: 'listen',
      file: 'main.js',
      note: 'Main solo recibe el aviso y lo muestra: una tarea cortita por tic.',
      code: `worker.onmessage = ({ data }) =>
  mostrar(data);
worker.postMessage({
  command: 'start',
  intervalMs: 500,
});`,
      angular: {
        file: 'reloj.ts',
        note: 'Cada aviso va al signal: una tarea cortita de main por tic.',
        code: `  constructor() {
    this.worker.onmessage = ({ data }) =>
      this.tics.set(data);
    this.worker.postMessage({
      command: 'start',
      intervalMs: 500,
    });
    inject(DestroyRef).onDestroy(() =>
      this.worker.terminate(),
    );
  }
}`,
      },
    },
    {
      id: 'tick',
      file: 'reloj.worker.js',
      note: 'Adentro del worker, el mismo setInterval, pero en su hilo. Cada tic se lo avisa a main con postMessage.',
      code: `addEventListener('message', ({ data }) => {
  let tics = 0;
  setInterval(
    () => postMessage(++tics),
    data.intervalMs,
  );
});`,
      angular: 'same',
    },
  ],
  setup: ({ scene }) => {
    scene.board('tics', '0');
    return () => scene.board(null);
  },
  async run(pathId, { scene, ctl, narrate, threads, code, touches }) {
    if (pathId === 'main') {
      scene.board('tics de main', '0');
      code('interval');
      narrate('Arranco mi setInterval… ¡y me cae un trabajo de 2,5 s encima!');
      code('block');
      await scene.dropOnMain(FREEZE);
      const done = threads.work('main', FREEZE_BAR);
      await settle();
      // A real setInterval, frozen for real: the number on the board is whatever got through.
      let ticks = 0;
      let handled = 0;
      const start = performance.now();
      const timer = setInterval(() => {
        ticks++;
        handled ||= performance.now();
      }, TICK_MS);
      busyBlock(FREEZE_MS); // <- everything freezes here
      done();
      await wait(80);
      clearInterval(timer);
      if (ticks) threads.take(threads.enqueue('tick', start + TICK_MS), 'tic', handled);
      await scene.boardValue(String(ticks));
      await scene.thaw();
      const due = FREEZE_MS / TICK_MS;
      return {
        caption: main(
          `Tenían que salir ${due} tics y ${ticks === 1 ? 'salió 1' : `salieron ${ticks}`}, tarde. Congelado no puedo marcar, y en mi fila espera un solo tic: los demás se pierden. Probá con un worker.`,
        ),
        completed: true,
      };
    }
    scene.board('tics del worker', '0');
    narrate('Yo traigo mi propio setInterval…', 'worker');
    code('create');
    await scene.workerEnter();
    code('tick');
    code('listen');
    narrate('Mi reloj corre en mi hilo. Tocá a main mientras tanto: sigue libre.', 'worker');
    const touched = touches();
    ctl.runWorker();
    let shown = 0;
    await until(() => {
      const n = ctl.workerTicks();
      if (n > shown) {
        shown = n;
        // El tic pasa en el hilo del worker; a main le llega un mensaje.
        threads.blip('worker', 'tick', 'tic');
        threads.blip('main', 'message');
        void scene.boardValue(String(n), 'worker');
      }
      return ctl.phase() === 'idle';
    });
    // El reto: un toque a main por tic, mientras el reloj corría en el worker.
    const challenge = shown >= 5 && touched() >= TICK_TOUCHES;
    await wait(700);
    scene.say('worker', `¡${shown} de 5!`);
    return {
      caption: worker(
        'Un tic cada 500 ms, puntual, y main nunca soltó sus malabares: mi setInterval corría en mi hilo y le avisaba con postMessage.',
      ),
      completed: shown >= 5,
      challenge,
    };
  },
};

// ── 02 · La fila de main: el event loop atiende de a uno ──
const queue: LevelScript = {
  intro: main(
    'Atiendo todo de a una cosa por vez, en fila: tus clics, el scroll, las animaciones. Congelame y, mientras tanto, tocá la escena varias veces.',
  ),
  problem: {
    what: 'Main va a quedar congelado 2,5 segundos',
    ask: '¿Se pierden los clics que hagas mientras tanto?',
  },
  paths: [
    {
      id: 'block',
      label: 'Congelar a main',
      at: 'main',
      hint: 'y enseguida tocá la escena varias veces',
      primary: true,
    },
  ],
  lesson:
    'Los clics no se pierden: esperan en la fila de tareas (el event loop). Pero main los atiende recién cuando termina lo que estaba haciendo, y para quien tocó eso se siente como una página rota.',
  code: [
    {
      id: 'listen',
      file: 'la-fila.js',
      note: 'Cada clic es una tarea: el navegador la pone en la fila de main, y main corre esta función cuando le toca.',
      code: `document.addEventListener(
  'pointerdown',
  (e) => atender(e),
);`,
      angular: {
        file: 'la-fila.ts',
        note: 'Lo mismo, declarado en el componente: Angular escucha y main corre atender cuando le toca.',
        code: `@Component({
  selector: 'app-la-fila',
  template: \`<p>{{ clics() }} clics</p>\`,
  host: {
    '(document:pointerdown)': 'atender()',
  },
})
export class LaFila {
  readonly clics = signal(0);

  atender() {
    this.clics.update((n) => n + 1);
  }
}`,
      },
    },
    {
      id: 'block',
      file: 'bloquear-main.js',
      note: 'Un bucle así es una sola tarea larga: mientras no termina, main no mira la fila.',
      code: `function bloquearMain(ms) {
  const fin = performance.now() + ms;
  // main no suelta el hilo hasta el final
  while (performance.now() < fin) {}
}

bloquearMain(2500);`,
      angular: {
        file: 'bloquear-main.ts',
        note: 'Es una función suelta: igual que sin Angular, y congela igual. Mientras no termina, main no mira la fila.',
        code: `export function bloquearMain(ms: number) {
  const fin = performance.now() + ms;
  // main no suelta el hilo hasta el final
  while (performance.now() < fin) {}
}`,
      },
    },
    {
      id: 'late',
      file: 'la-fila.js',
      note: 'Ningún clic se pierde: e.timeStamp es la hora del toque, así que la resta con ahora es lo que esperó en la fila.',
      code: `document.addEventListener(
  'pointerdown',
  (e) => {
    const ahora = performance.now();
    const espera = ahora - e.timeStamp;
    console.log('esperó', espera, 'ms');
  },
);`,
      angular: {
        file: 'clic-tarde.ts',
        note: 'Ningún clic se pierde: con $event llega la hora del toque, y la resta con ahora es lo que esperó en la fila.',
        code: `@Component({
  selector: 'app-clic-tarde',
  template: \`<p>esperó {{ espera() }} ms</p>\`,
  host: {
    '(document:pointerdown)':
      'atender($event)',
  },
})
export class ClicTarde {
  readonly espera = signal(0);

  atender(e: PointerEvent) {
    const ahora = performance.now();
    this.espera.set(ahora - e.timeStamp);
  }
}`,
      },
    },
    {
      id: 'chunk',
      file: 'trocear.js',
      note: 'La salida: cortar el trabajo en pedazos para que la fila avance entre uno y otro. Si es pesado de verdad, va a un worker.',
      code: `const pausa = () =>
  new Promise((r) => setTimeout(r));

async function procesar(items) {
  for (const [i, item] of items.entries()) {
    hacerAlgo(item);
    // cada 500, main atiende la fila
    if (i % 500 === 0) await pausa();
  }
}`,
      angular: {
        file: 'procesador.ts',
        note: 'En un servicio: entre pedazo y pedazo, Angular puede pintar el avance. Si es pesado de verdad, va a un worker.',
        code: `const pausa = () =>
  new Promise((r) => setTimeout(r));

@Injectable({ providedIn: 'root' })
export class Procesador {
  readonly hechos = signal(0);

  async procesar(items: Item[]) {
    for (const [i, item] of items.entries()) {
      hacerAlgo(item);
      this.hechos.set(i + 1);
      // cada 500, main atiende la fila
      if (i % 500 === 0) await pausa();
    }
  }
}`,
      },
    },
  ],
  setup: ({ scene, stage, code }) => {
    scene.board('clics en fila', '0');
    // El primer toque a la escena muestra cómo se escucha un clic.
    const firstTap = () => code('listen');
    stage.addEventListener('pointerdown', firstTap, { once: true });
    return () => {
      stage.removeEventListener('pointerdown', firstTap);
      scene.board(null);
    };
  },
  async run(_pathId, { scene, stage, narrate, threads, code }) {
    scene.board('clics en fila', '0');
    code('listen');
    code('block');
    narrate('¡Se me viene encima un trabajo de 2,5 s! Prepará el dedo…');
    await scene.dropOnMain(FREEZE);
    // Only now: taps made while the block was still falling did not wait in the queue.
    narrate('¡Quedé congelado! Tocá la escena ahora, varias veces.');
    const done = threads.work('main', FREEZE_BAR);
    await settle();

    // Los toques del congelamiento quedan en cola y se despachan apenas main se
    // suelta: todo lo que llega mientras estos oyentes están puestos esperó en la
    // fila. Se atrapan antes de que lleguen a la escena (si no, main los toma por
    // cosquillas). El atraso sale de `timeStamp` (la hora real del toque); si el
    // navegador no la da, se muestra solo que esperó.
    // `handled` es cuándo main atendió el toque de verdad: al soltarse.
    const queued: { x: number; y: number; late: number; handled: number }[] = [];
    let start = 0;
    const lateOf = (e: Event) => performance.now() - Math.max(e.timeStamp, start);
    const onTap = (e: PointerEvent) => {
      e.stopPropagation();
      queued.push({
        ...scene.toScene(e.clientX, e.clientY),
        late: lateOf(e),
        handled: performance.now(),
      });
    };
    const onKey = (e: KeyboardEvent) => {
      queued.push({
        x: 260 + queued.length * 40,
        y: 230,
        late: lateOf(e),
        handled: performance.now(),
      });
    };
    stage.addEventListener('pointerdown', onTap, true);
    addEventListener('keydown', onKey, true);
    start = performance.now();
    busyBlock(FREEZE_MS); // <- acá se congela todo
    done();
    await wait(80);
    stage.removeEventListener('pointerdown', onTap, true);
    removeEventListener('keydown', onKey, true);

    // Recién ahora main puede dibujar la fila: cada clic, en la hora en que llegó.
    // La escena lo repite despacio; el panel usa las horas reales.
    const shown = queued
      .slice(0, 12)
      .map((c) => ({ ...c, id: threads.enqueue('click', c.handled - c.late) }));
    const thawing = scene.thaw();
    let n = 0;
    await Promise.all(
      shown.map(async (c, i) => {
        await wait(i * 220);
        await scene.queuedClick(
          c.x,
          c.y,
          c.late >= LATE_MIN_MS ? `+${secs(c.late)} s` : '¡esperé!',
        );
        threads.take(c.id, 'clic', c.handled);
        await scene.boardValue(String(++n));
      }),
    );
    await thawing;
    if (queued.length) code('late');
    if (!queued.length) {
      return {
        caption: main(
          'Estuve congelado 2,5 s, pero no llegaste a tocar nada. Probá de nuevo: tocá la escena mientras estoy congelado.',
        ),
        completed: false,
      };
    }
    const worst = Math.max(...queued.map((c) => c.late));
    const times = `${queued.length} ${queued.length === 1 ? 'vez' : 'veces'}`;
    return {
      caption: main(
        `Tocaste ${times} durante el congelamiento y ninguno se perdió: esperaron en la fila y los atendí recién al soltarme` +
          (worst >= LATE_MIN_MS ? `, el más viejo con ${secs(worst)} s de atraso.` : '.'),
      ),
      completed: true,
      challenge: queued.length >= QUEUE_CLICKS,
    };
  },
};

// ── 16 · Lo que no se congela: el compositor anima sin main ──
const fan: LevelScript = {
  intro: main(
    'En la pared hay un ventilador que gira con una animación CSS. Y a mí está por caerme un trabajo largo.',
  ),
  problem: {
    what: 'Main va a quedar congelado 2,5 segundos',
    ask: '¿Se frena también el ventilador de la pared?',
  },
  paths: [
    {
      id: 'main',
      label: 'Congelar a main',
      at: 'main',
      hint: 'le damos un trabajo de 2,5 segundos',
    },
    {
      id: 'worker',
      label: 'El trabajo, a un worker',
      at: 'door',
      hint: 'el mismo trabajo, en otro hilo',
      primary: true,
    },
  ],
  lesson:
    'Una animación CSS de transform u opacity la mueve el compositor, otro hilo del navegador: sigue aunque main esté congelado. Lo que se anima con JavaScript sí se congela. Para que todo siga vivo, el trabajo pesado va a un worker.',
  compositor: 'gira el ventilador · CSS',
  code: [
    {
      id: 'css',
      file: 'ventilador.css',
      note: 'Una animación CSS de transform no la mueve main: el navegador se la pasa al compositor, otro hilo.',
      code: `.ventilador {
  animation: girar 0.9s linear infinite;
}

/* transform y opacity: el compositor */
@keyframes girar {
  to {
    transform: rotate(360deg);
  }
}`,
      angular: 'same',
    },
    {
      id: 'block',
      file: 'en-main.js',
      note: 'El trabajo pesado en main lo traba entero: lo que dibuja main (el reloj, el pulso) se frena; el ventilador no.',
      code: `bloquearMain(2500);`,
      angular: {
        file: 'taller-en-main.ts',
        note: 'El ventilador sigue girando, pero el componente queda congelado: main no atiende ni pinta.',
        code: `@Component({
  selector: 'app-taller-en-main',
  styleUrl: './ventilador.css',
  template: \`
    <div class="ventilador"></div>
    <button (click)="congelar()">Congelar</button>
  \`,
})
export class TallerEnMain {
  congelar() {
    bloquearMain(2500);
  }
}`,
      },
    },
    {
      id: 'create',
      file: 'main.js',
      note: 'El mismo trabajo, en un worker: main queda libre y todo sigue vivo.',
      code: `const worker = new Worker(
  new URL('./trabajo.worker.js', import.meta.url),
  { type: 'module' },
);
// main se entera recién al final
worker.onmessage = () => mostrar('¡listo!');
worker.postMessage({ ms: 2500 });`,
      angular: {
        file: 'taller.ts',
        note: 'El mismo trabajo, en un worker: el componente sigue atendiendo y recibe el aviso al final.',
        code: `@Component({
  selector: 'app-taller',
  styleUrl: './ventilador.css',
  template: \`
    <div class="ventilador"></div>
    <button (click)="empezar()">Empezar</button>
    <p>{{ estado() }}</p>
  \`,
})
export class Taller {
  readonly estado = signal('');
  private readonly worker = new Worker(
    new URL('./trabajo.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    this.worker.onmessage = () =>
      this.estado.set('¡listo!');
    inject(DestroyRef).onDestroy(() =>
      this.worker.terminate(),
    );
  }

  empezar() {
    this.worker.postMessage({ ms: 2500 });
  }
}`,
      },
    },
  ],
  setup: ({ scene, code }) => {
    const node = document.createElement('div');
    node.innerHTML =
      '<div class="lv-fan"><div class="lv-fan-blades"><i></i><i></i><i></i></div><b></b><span>CSS</span></div>';
    code('css');
    return scene.pin(node, 330, 150);
  },
  async run(pathId, { scene, ctl, narrate, threads, code, touches }) {
    if (pathId === 'main') {
      code('block');
      narrate('Me congelo 2,5 s. Mirá el ventilador, el reloj, el pulso y los hilos.');
      await scene.dropOnMain(FREEZE);
      const done = threads.work('main', FREEZE_BAR);
      ctl.blockMainComp();
      await until(() => ctl.compMode() === 'idle');
      done();
      await scene.thaw();
      return {
        caption: main(
          'Estuve congelado: el reloj y el pulso se frenaron, y la escena también. Pero el ventilador nunca paró: lo gira el compositor, no yo. Mirá su carril en los hilos: siguió andando.',
        ),
        completed: true,
      };
    }
    narrate('Me llevo el mismo trabajo a mi hilo…', 'worker');
    code('create');
    await scene.handToWorker(['mismo trabajo', '4 000 000']);
    const done = threads.work('worker', 'trabajo pesado');
    narrate('El trabajo está en el hilo del worker y yo sigo libre: tocame o levantame.');
    const lifted = touches('lift');
    ctl.blockWorkerComp();
    await until(() => ctl.compMode() === 'idle');
    done();
    // El reto: main se dejó levantar mientras el worker hacía el trabajo.
    const challenge = lifted() > 0;
    threads.blip('main', 'message');
    await scene.deliver('¡listo!');
    return {
      caption: worker(
        'Mismo trabajo, y nada se frenó: ni el ventilador (lo mueve el compositor) ni main con sus malabares (el trabajo estaba en mi hilo).',
      ),
      completed: true,
      challenge,
    };
  },
};

export const SCRIPTS: Record<ScriptedScene, LevelScript> = { prologue, counter, queue, fan };
