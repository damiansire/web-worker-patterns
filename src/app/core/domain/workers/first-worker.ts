import { WorkerLike } from './worker-like';

/**
 * The smallest worker there is, in the two files it takes. It is what the player builds at the
 * end of the story and what `public/mi-primer-worker.html` has inside: what is shown is the text
 * that runs.
 */

/** Goes in the page, inside a `<script>`. */
export const PAGE_CODE = `const worker = new Worker('worker.js');
worker.postMessage(3000000);
worker.onmessage = (mensaje) => {
  mostrar(mensaje.data);
};`;

/** Goes in `worker.js`. */
export const WORKER_CODE = `onmessage = (mensaje) => {
  const total = contar(mensaje.data);
  postMessage(total);
};`;

/** The hard work, also in `worker.js`: how many prime numbers there are, one by one. */
export const COUNT_CODE = `function contar(hasta) {
  let total = 0;
  for (let numero = 2; numero <= hasta; numero++) {
    let esPrimo = true;
    for (let divisor = 2; divisor * divisor <= numero; divisor++) {
      if (numero % divisor === 0) {
        esPrimo = false;
        break;
      }
    }
    if (esPrimo) total++;
  }
  return total;
}`;

/** The number that the page sends in `PAGE_CODE`. */
export const UP_TO = 3_000_000;

export interface FirstAnswer {
  total: number;
  /** From sending the message to having the answer. */
  ms: number;
}

/** `worker.js`, made in memory with the text of the page: there is no file to look for. */
function createFirstWorker(): WorkerLike {
  const file = new Blob([`${WORKER_CODE}\n${COUNT_CODE}`], { type: 'text/javascript' });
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
    worker.onmessage = ({ data }) => done({ total: data as number, ms: performance.now() - start });
    worker.onerror = () => fail(new Error('the first worker did not start'));
    worker.postMessage(UP_TO);
  }).finally(stop);
  return { answer, stop };
}
