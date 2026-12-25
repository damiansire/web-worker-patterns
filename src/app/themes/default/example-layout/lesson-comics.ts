import { WorkerLook } from './lesson-stage.service';

/** What is between main and the workers, on its way or standing there. */
export type Thing =
  'letter' | 'carton' | 'cartons' | 'heavy' | 'pieces' | 'photo' | 'canvas' | 'wall' | 'clock';

/** A still drawing: main at the left, the workers at the right. */
export interface Picture {
  main?: 'idle' | 'asking' | 'glad' | 'busy' | 'copying';
  /** Two pages, in the place of main. */
  tabs?: boolean;
  workers?: readonly WorkerLook[];
  /** They are just coming up. */
  arriving?: boolean;
  flies?: { what: Thing; to: 'main' | 'worker' };
  /** On the floor, between the two. */
  stands?: Thing;
  /** What main has at hand: it has arrived, or he keeps it. */
  has?: Thing;
}

/** A moment of what happens in a lesson, with its line of the code. */
export interface Vignette {
  /** What main says about it: for whoever reads code for the first time. */
  says: string;
  /** As the code of the lesson has it (`lesson-comics.spec.ts`); `…` is what was left out. */
  line: string;
  /** In the file it is written before, and it runs at the end. */
  waits?: boolean;
  draw: Picture;
}

const IDLE: WorkerLook = { mood: 'idle' };
const GLAD: WorkerLook = { mood: 'glad' };
const GONE: WorkerLook = { mood: 'gone' };
const WORKING: WorkerLook = { mood: 'busy', holds: 'heavy' };
/** With the photo of the lesson in its box. */
const FIXING: WorkerLook = { mood: 'busy' };
const PAINTER: WorkerLook = { mood: 'painting', brush: true };
const TEAM: readonly WorkerLook[] = [1, 2, 3, 4].map((n) => ({ mood: 'idle', n }));

/** What happens in each lesson, in three or four moments: the code, for whoever knows little. */
export const COMICS: Readonly<Record<string, readonly Vignette[]>> = {
  '03-basic-communication': [
    {
      says: 'Llamo a un worker: otro archivo, otro hilo.',
      line: 'new Worker(…)',
      draw: { main: 'asking', workers: [IDLE], arriving: true },
    },
    {
      says: 'Le mando la carta.',
      line: "worker.postMessage('hola')",
      draw: { main: 'asking', workers: [IDLE], flies: { what: 'letter', to: 'worker' } },
    },
    {
      says: 'La lee y me contesta en mayúsculas.',
      line: 'postMessage(data.toUpperCase())',
      draw: { main: 'idle', workers: [GLAD], flies: { what: 'letter', to: 'main' } },
    },
    {
      says: 'Su respuesta me llega acá.',
      line: 'worker.onmessage = …',
      waits: true,
      draw: { main: 'glad', workers: [IDLE], has: 'letter' },
    },
  ],
  '04-offloading-computation': [
    {
      says: 'Llamo a un worker.',
      line: 'new Worker(…)',
      draw: { main: 'asking', workers: [IDLE], arriving: true },
    },
    {
      says: 'Le paso la foto, y yo quedo libre.',
      line: 'worker.postMessage(foto)',
      draw: { main: 'asking', workers: [IDLE], flies: { what: 'photo', to: 'worker' } },
    },
    {
      says: 'La arregla en su hilo, de a franjas.',
      line: 'postMessage({ franja, y })',
      draw: { main: 'idle', workers: [FIXING] },
    },
    {
      says: 'Cada franja me llega acá, y la pinto.',
      line: 'worker.onmessage = …',
      waits: true,
      draw: { main: 'asking', workers: [FIXING], flies: { what: 'photo', to: 'main' } },
    },
  ],
  '05-error-handling': [
    {
      says: 'Si avisa que sigue, el reloj vuelve a cero.',
      line: "if (data === 'mitad') esperar()",
      draw: { main: 'idle', workers: [WORKING], flies: { what: 'letter', to: 'main' } },
    },
    {
      says: 'Si falla, el error me llega solo.',
      line: 'nuevo.onerror = …',
      draw: { main: 'asking', workers: [{ mood: 'hurt' }] },
    },
    {
      says: 'Si se calla, miro el reloj.',
      line: 'reloj = setTimeout(…)',
      draw: {
        main: 'idle',
        workers: [{ mood: 'lost', holds: 'endless' }],
        stands: 'clock',
      },
    },
    {
      says: 'Y si no llegó nada, lo despido.',
      line: 'worker.terminate()',
      draw: { main: 'asking', workers: [GONE] },
    },
  ],
  '06-lifecycle-termination': [
    {
      says: 'Cada vez que empieza, creo uno nuevo.',
      line: 'worker = new Worker(…)',
      draw: { main: 'asking', workers: [IDLE], arriving: true },
    },
    {
      says: 'En cada paso me avisa por dónde va.',
      line: 'postMessage(paso)',
      draw: { main: 'idle', workers: [WORKING], flies: { what: 'letter', to: 'main' } },
    },
    {
      says: 'Lo corto en el medio, sin esperarlo.',
      line: 'worker?.terminate()',
      draw: { main: 'asking', workers: [GONE] },
    },
    {
      says: 'Ese ya no sirve: me olvido de él.',
      line: 'worker = undefined',
      draw: { main: 'idle' },
    },
  ],
  '07-transferable-objects': [
    {
      says: 'Miles de cositas sueltas: las copio, y me ocupan.',
      line: 'worker.postMessage(cositas)',
      draw: { main: 'copying', workers: [IDLE] },
    },
    {
      says: 'En una sola caja, se la doy en el acto.',
      line: 'worker.postMessage(caja, [caja])',
      draw: { main: 'asking', workers: [IDLE], flies: { what: 'carton', to: 'worker' } },
    },
    {
      says: 'La caja ya no es mía: me quedó en cero.',
      line: 'console.log(caja.byteLength)',
      draw: { main: 'idle', workers: [{ mood: 'busy', holds: 'box' }] },
    },
    {
      says: 'Si yo también la uso, le mando una copia.',
      line: 'worker.postMessage(foto)',
      draw: {
        main: 'idle',
        workers: [IDLE],
        has: 'photo',
        flies: { what: 'photo', to: 'worker' },
      },
    },
  ],
  '15-clone-cost': [
    {
      says: 'Una caja pesada, de una sola pieza.',
      line: 'armarCaja(8, 1)',
      draw: { main: 'asking', stands: 'carton' },
    },
    {
      says: 'Otra que pesa igual, hecha de miles de pedazos.',
      line: 'armarCaja(8, 200_000)',
      draw: { main: 'asking', stands: 'pieces' },
    },
    {
      says: 'La copia la hago yo, y mientras no contesto.',
      line: 'worker.postMessage(caja)',
      draw: { main: 'copying', workers: [IDLE] },
    },
    {
      says: 'Mido las dos: lo caro son los pedazos.',
      line: 'performance.now() - inicio',
      draw: { main: 'asking', workers: [IDLE], stands: 'clock' },
    },
  ],
  '10-worker-pool': [
    {
      says: 'Un equipo: nacen una vez y sirven para todas.',
      line: 'const equipo = …',
      draw: { workers: TEAM, arriving: true },
    },
    {
      says: 'Las cajas esperan en una sola fila.',
      line: 'const cajas = …',
      draw: { main: 'idle', stands: 'cartons' },
    },
    {
      says: 'El que está libre saca la primera.',
      line: 'cajas.shift()',
      draw: {
        stands: 'cartons',
        workers: [
          { mood: 'busy', holds: 'box', n: 1 },
          { mood: 'busy', holds: 'heavy', n: 2 },
        ],
      },
    },
    {
      says: 'Y cuando termina, saca otra.',
      line: 'darleOtra(worker); …',
      draw: {
        workers: [
          { mood: 'busy', holds: 'light', n: 1 },
          { mood: 'busy', holds: 'heavy', n: 2 },
          { mood: 'busy', holds: 'light', n: 3 },
          { mood: 'busy', holds: 'heavy', n: 4 },
        ],
      },
    },
  ],
  '09-worker-limits': [
    {
      says: 'Pregunto cuántos hilos entran a la vez.',
      line: 'navigator.hardwareConcurrency',
      draw: { main: 'asking', workers: TEAM.slice(0, 2) },
    },
    {
      says: 'A cada worker le doy una caja.',
      line: 'worker.postMessage(1)',
      draw: { main: 'asking', workers: [IDLE], flies: { what: 'carton', to: 'worker' } },
    },
    {
      says: 'Cuando la termina, agarra otra.',
      line: 'worker.onmessage = agarrar',
      draw: { main: 'idle', workers: [{ mood: 'busy', holds: 'box' }], stands: 'carton' },
    },
    {
      says: 'Con el doble no va más rápido: se turnan.',
      line: '[1, lugar, lugar * 2]',
      draw: {
        workers: [
          { mood: 'busy', holds: 'box', n: 1 },
          { mood: 'waiting', n: 2 },
          { mood: 'waiting', n: 3 },
        ],
      },
    },
  ],
  '11-backpressure-scheduling': [
    {
      says: 'Cada letra que escribís es un pedido.',
      line: "campo.addEventListener('input', …)",
      draw: { main: 'asking', workers: [IDLE], flies: { what: 'letter', to: 'worker' } },
    },
    {
      says: 'Si está ocupado, me guardo solo el último.',
      line: 'if (ocupado) guardado = campo.value',
      draw: {
        main: 'idle',
        workers: [{ mood: 'busy', search: 'na' }],
        has: 'letter',
      },
    },
    {
      says: 'Busca en su hilo y me contesta.',
      line: 'postMessage({ texto, hallados })',
      draw: { main: 'idle', workers: [GLAD], flies: { what: 'letter', to: 'main' } },
    },
    {
      says: 'Recién ahí le paso el que guardé.',
      line: 'pedir(guardado)',
      draw: { main: 'asking', workers: [IDLE], flies: { what: 'letter', to: 'worker' } },
    },
  ],
  '14-offscreen-canvas': [
    {
      says: 'Le doy el lienzo al worker, para siempre.',
      line: 'canvas.transferControlToOffscreen()',
      draw: { main: 'asking', workers: [IDLE], flies: { what: 'canvas', to: 'worker' } },
    },
    {
      says: 'Pinta cuadro por cuadro, aunque yo esté ocupado.',
      line: 'requestAnimationFrame(cuadro)',
      draw: { main: 'busy', workers: [PAINTER], stands: 'canvas' },
    },
    {
      says: 'Tu dedo lo oigo yo, y se lo cuento.',
      line: 'worker.postMessage({ dedo })',
      draw: { main: 'asking', workers: [IDLE], flies: { what: 'letter', to: 'worker' } },
    },
  ],
  '08-shared-worker': [
    {
      says: 'Cada pestaña llama al mismo worker.',
      line: 'new SharedWorker(…)',
      draw: { tabs: true, workers: [IDLE], arriving: true },
    },
    {
      says: 'Le habla por su puerto, que es su propia línea.',
      line: "worker.port.postMessage('sumar')",
      draw: { tabs: true, workers: [IDLE], flies: { what: 'letter', to: 'worker' } },
    },
    {
      says: 'La cuenta la lleva él, una sola vez.',
      line: 'total++',
      draw: { tabs: true, workers: [{ mood: 'busy', holds: 'light' }] },
    },
    {
      says: 'Y les avisa a todas.',
      line: 'p.postMessage(total)',
      draw: { tabs: true, workers: [GLAD], flies: { what: 'letter', to: 'main' } },
    },
  ],
  '12-shared-array-buffer': [
    {
      says: 'Una memoria que ven todos los hilos.',
      line: 'new SharedArrayBuffer(…)',
      draw: { main: 'asking', stands: 'wall' },
    },
    {
      says: 'No se copia: a los dos les paso la misma.',
      line: 'pintor.postMessage({ memoria, quien })',
      draw: {
        workers: [
          { mood: 'idle', brush: true, n: 1 },
          { mood: 'idle', brush: true, n: 2 },
        ],
        stands: 'wall',
      },
    },
    {
      says: 'Mira y anota de una vez: nadie se mete.',
      line: 'Atomics.add(pared, 24, 1)',
      draw: {
        workers: [
          { mood: 'painting', brush: true, n: 1 },
          { mood: 'waiting', n: 2 },
        ],
        stands: 'wall',
      },
    },
  ],
  '13-graceful-degradation': [
    {
      says: 'Primero pregunto si hay workers.',
      line: "typeof Worker !== 'undefined'",
      draw: { main: 'asking', workers: [GONE] },
    },
    {
      says: 'Si hay, la foto la arregla él.',
      line: 'await arreglarEnWorker(foto)',
      draw: { main: 'idle', workers: [FIXING] },
    },
    {
      says: 'Si no hay, la arreglo yo, aunque me ocupe.',
      line: 'return arreglar(foto)',
      draw: { main: 'busy' },
    },
  ],
};

/** What to look for in the file: the line up to where something was left out. */
export const beginningOf = (line: string) => line.split('…')[0].trimEnd();
