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
 * A level is a talk: main asks, the answers are what the person says back, and whoever did
 * the work tells how it went, in a bubble next to them. The lines are short, in the first
 * person, and what the person has to do always comes from one of them.
 *
 * Cada nivel cuenta además lo que hace cada hilo (`threads`, el panel "Hilos
 * del navegador") y arma su código de a poco (`code`): cada pedazo aparece
 * cuando pasa lo que hace, con una línea que lo explica.
 */

/** Who a line belongs to. Frozen, main can't talk: the line is a note on ice, said by nobody. */
export type Speaker = Who | 'frozen';

/** One line of the talk. */
export interface Line {
  who: Speaker;
  text: string;
}

/** The problem of the level: what has to be solved, and how main asks for it. */
export interface Problem {
  what: string;
  ask: string;
}

export interface LevelPath {
  id: string;
  /** What the person answers to main. */
  label: string;
  /** Dónde se elige: sobre main, o en la puerta por donde entra el worker. */
  at: 'main' | 'door';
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
  /** Changes the line of the talk while the path runs (main says it by default). */
  narrate(text: string, who?: Speaker): void;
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
  /** What main suggests next, said only while the level isn't cleared. */
  next?: string;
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
  /** What the person asks main once the level is cleared. */
  why: string;
  /** What main answers: what is left of the level. */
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
    'Acá me ves trabajando. Cada pelota es algo que atiendo: un clic, el scroll, una animación.',
  ),
  problem: {
    what: `Hay que contar los números primos hasta ${fmt(PRIMES)}`,
    ask: 'Ahora hay que contar los primos hasta 5.000.000. ¿Lo hago yo o se lo pasás a un worker, que es otro hilo?',
  },
  paths: [
    { id: 'main', label: 'Hacelo vos, main', at: 'main' },
    { id: 'worker', label: 'Que lo haga un worker', at: 'door', primary: true },
  ],
  why: '¿Y por qué con el worker no te congelaste?',
  lesson:
    'Porque la cuenta corrió en otro hilo. Todo lo de la página pasa por mí: si me das algo largo, se congela entera. Un worker lo hace aparte y me avisa al terminar.',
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
      narrate('Dale… ¡uy, se me viene encima y tengo las manos ocupadas!');
      await scene.dropOnMain();
      narrate('Main está congelado, y la página entera con él.', 'frozen');
      const done = threads.work('main', 'contar primos');
      await settle();
      const t0 = performance.now();
      const count = countPrimesUpTo(PRIMES); // acá se congela todo
      const ms = Math.round(performance.now() - t0);
      done();
      await scene.thaw();
      return {
        caption: main(
          `Conté ${fmt(count)} primos, pero congelé la página ${fmt(ms)}\xa0ms: se frenaron hasta el reloj y el pulso.`,
        ),
        next: 'Probá con un worker.',
        completed: true,
      };
    }
    const factory = EXAMPLES.find((e) => e.id === PRIMES_EXAMPLE)?.workerFactory;
    if (!factory) return { caption: main('No hay worker para este cálculo.'), completed: false };
    narrate('¡Worker, te llaman! Yo sigo con lo mío.');
    // Otro hilo, otra voz: el worker toca a la par y main no pierde el ritmo.
    music('worker');
    code('create');
    await scene.handToWorker();
    narrate('El worker cuenta en su hilo y yo sigo con mis malabares. Tocame mientras tanto.');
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
        `¡Listo! ${fmt(result.count)} primos en ${fmt(ms)}\xa0ms, y main no soltó ni una pelota.`,
      ),
      completed: true,
      challenge,
    };
  },
};

// ── 01 · Tic, tac: setInterval corre en el hilo que lo creó ──
const counter: LevelScript = {
  intro: main(
    'Hay que marcar cinco tics, uno cada medio segundo, con setInterval. Fácil… si nadie me interrumpe.',
  ),
  problem: {
    what: 'Hay que marcar cinco tics, uno cada medio segundo',
    ask: '¿Los marco yo o los marca un worker, que tiene su propio reloj?',
  },
  paths: [
    { id: 'main', label: 'Marcalos vos, main', at: 'main' },
    { id: 'worker', label: 'Que los marque un worker', at: 'door', primary: true },
  ],
  why: '¿Y por qué con el worker no se perdió ninguno?',
  lesson:
    'Porque setInterval corre en el hilo que lo creó. Si ese hilo se congela, un solo tic espera y los demás se pierden. En un worker, el reloj sigue aunque yo esté ocupado.',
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
      narrate('Arranco mi setInterval… ¡y justo me cae un trabajo de 2,5 s!');
      code('block');
      await scene.dropOnMain(FREEZE);
      narrate('Main está congelado: el tic vence, pero nadie lo puede marcar.', 'frozen');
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
          `Tenían que salir ${due} tics y ${ticks === 1 ? 'salió 1' : `salieron ${ticks}`}, tarde. En mi fila espera un solo tic: los demás se pierden.`,
        ),
        next: 'Probá con un worker.',
        completed: true,
      };
    }
    scene.board('tics del worker', '0');
    narrate('¡Worker, vení, y traé tu reloj!');
    code('create');
    await scene.workerEnter();
    code('tick');
    code('listen');
    narrate('Mi setInterval corre en mi hilo. Tocá a main mientras marco: sigue libre.', 'worker');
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
    return {
      caption: worker(
        `¡${shown} de 5, uno cada 500\xa0ms! Por cada tic le mandé un mensaje a main con postMessage.`,
      ),
      completed: shown >= 5,
      challenge,
    };
  },
};

// ── 02 · La fila de main: el event loop atiende de a uno ──
const queue: LevelScript = {
  intro: main(
    'Atiendo de a una cosa por vez, en fila. Ahora me va a caer un trabajo de 2,5 segundos: mientras esté congelado, tocá la escena varias veces.',
  ),
  problem: {
    what: 'Main va a quedar congelado 2,5 segundos',
    ask: '¿Se pierden esos clics?',
  },
  paths: [
    {
      id: 'block',
      label: 'Probemos: congelate',
      at: 'main',
      primary: true,
    },
  ],
  why: '¿Y por qué no se perdieron?',
  lesson:
    'Porque cada clic espera en mi fila de tareas hasta que termino lo que estaba haciendo: así funciona el event loop. No se pierde, pero para quien tocó, la página parece rota.',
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
    narrate('¡Ahí viene! Prepará el dedo…');
    await scene.dropOnMain(FREEZE);
    // Only now: taps made while the block was still falling did not wait in the queue.
    narrate('Main está congelado. ¡Tocá la escena ahora, varias veces!', 'frozen');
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
    if (shown.length) narrate('¡Uf! Ahora sí: atiendo los que esperaban, de a uno.');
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
          'Ya volví, pero no llegaste a tocar nada. Probemos otra vez: tocá la escena mientras estoy congelado.',
        ),
        completed: false,
      };
    }
    const worst = Math.max(...queued.map((c) => c.late));
    const times = `${queued.length} ${queued.length === 1 ? 'vez' : 'veces'}`;
    return {
      caption: main(
        `Tocaste ${times} y no se perdió ningún clic: esperaron en mi fila.` +
          (worst >= LATE_MIN_MS ? ` El que más esperó, ${secs(worst)} s.` : ''),
      ),
      completed: true,
      challenge: queued.length >= QUEUE_CLICKS,
    };
  },
};

// ── 16 · Lo que no se congela: el compositor anima sin main ──
const fan: LevelScript = {
  intro: main(
    'El ventilador de la pared gira con una animación CSS. Y hay un trabajo de 2,5 segundos por hacer.',
  ),
  problem: {
    what: 'Hay que hacer un trabajo de 2,5 segundos sin que se frene la página',
    ask: 'Si lo hago yo, me congelo. ¿Se frenará también el ventilador?',
  },
  paths: [
    {
      id: 'main',
      label: 'Hacelo vos, main',
      at: 'main',
    },
    {
      id: 'worker',
      label: 'Que lo haga un worker',
      at: 'door',
      primary: true,
    },
  ],
  why: '¿Y por qué el ventilador nunca para?',
  lesson:
    'Porque una animación CSS de transform u opacity la mueve el compositor, otro hilo del navegador. Lo que animo yo, con JavaScript, sí se frena conmigo.',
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
      narrate('Allá voy. Mirá el ventilador, el reloj y el pulso…');
      await scene.dropOnMain(FREEZE);
      narrate('Main está congelado: el reloj y el pulso se frenaron. ¿Y el ventilador?', 'frozen');
      const done = threads.work('main', FREEZE_BAR);
      ctl.blockMainComp();
      await until(() => ctl.compMode() === 'idle');
      done();
      await scene.thaw();
      return {
        caption: main(
          'El reloj, el pulso y yo nos frenamos. El ventilador no: lo gira el compositor. Mirá su renglón en los hilos, acá abajo.',
        ),
        next: 'Ahora probá con un worker.',
        completed: true,
      };
    }
    narrate('¡Worker, este trabajo es para vos!');
    code('create');
    await scene.handToWorker(['mismo trabajo', '4 000 000']);
    const done = threads.work('worker', 'trabajo pesado');
    narrate('El worker trabaja en su hilo y yo sigo libre: arrastrame, vas a ver.');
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
        'Hice el mismo trabajo en mi hilo y no se frenó nada: ni el ventilador ni main.',
      ),
      completed: true,
      challenge,
    };
  },
};

export const SCRIPTS: Record<ScriptedScene, LevelScript> = { prologue, counter, queue, fan };
