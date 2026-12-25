import { WorkerLike } from './worker-like';

/**
 * The smallest worker there is, in the two files it takes. It is what the player builds at the
 * end of the story and what `public/mi-primer-worker.html` has inside: what is shown is the text
 * that runs.
 */

/** Goes in the page, inside a `<script>`. */
export const PAGE_CODE = `const worker = new Worker('worker.js');
worker.postMessage(60_000_000);
worker.onmessage = (mensaje) => {
  mostrar(mensaje.data);
};`;

/** Goes in `worker.js`. */
export const WORKER_CODE = `onmessage = (mensaje) => {
  const seises = tirar(mensaje.data);
  postMessage(seises);
};`;

/** The hard work, also in `worker.js`: the most sixes in a row, throwing a die again and again. */
export const THROW_CODE = `function tirar(veces) {
  let seguidos = 0;
  let record = 0;
  for (let i = 0; i < veces; i++) {
    const dado = 1 + Math.floor(Math.random() * 6);
    seguidos = dado === 6 ? seguidos + 1 : 0;
    if (seguidos > record) record = seguidos;
  }
  return record;
}`;

/** The number that the page sends in `PAGE_CODE`. */
export const THROWS = 60_000_000;

export interface FirstAnswer {
  /** The most in a row, and it is another one each time. */
  sixes: number;
  /** From sending the message to having the answer. */
  ms: number;
}

/** `worker.js`, made in memory with the text of the page: there is no file to look for. */
function createFirstWorker(): WorkerLike {
  const file = new Blob([`${WORKER_CODE}\n${THROW_CODE}`], { type: 'text/javascript' });
  const url = URL.createObjectURL(file);
  try {
    return new Worker(url);
  } finally {
    // Not right away: the browser may still have to read it.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

/** Runs it for real. `stop` is for whoever leaves before the answer comes. */
export function runFirstWorker(create: () => WorkerLike = createFirstWorker): {
  answer: Promise<FirstAnswer>;
  stop: () => void;
} {
  let worker: WorkerLike | null = null;
  const stop = () => worker?.terminate();
  const answer = new Promise<FirstAnswer>((done, fail) => {
    worker = create();
    const start = performance.now();
    worker.onmessage = ({ data }) => done({ sixes: data as number, ms: performance.now() - start });
    worker.onerror = () => fail(new Error('the first worker did not start'));
    worker.postMessage(THROWS);
  }).finally(stop);
  return { answer, stop };
}
