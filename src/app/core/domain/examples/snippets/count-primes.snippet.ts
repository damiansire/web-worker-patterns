import { typed } from './typed';

/**
 * A heavy count, complete: the lessons that give it to a worker show these same files, so what is
 * copied from any of them runs.
 */
const COUNT_PRIMES = `function contarPrimos(hasta) {
  let primos = 0;
  for (let n = 2; n <= hasta; n++) {
    let divisor = 2;
    while (divisor * divisor <= n && n % divisor) {
      divisor++;
    }
    if (divisor * divisor > n) primos++;
  }
  return primos;
}`;

/** The worker by itself, for when nobody else counts. */
export const PRIMES_WORKER = `// Una cuenta pesada: cuántos primos hay hasta ahí.
${COUNT_PRIMES}

addEventListener('message', ({ data: hasta }) => {
  postMessage(contarPrimos(hasta));
});`;

/** The count on its own and the worker that uses it, for when main may do it too. */
export const PRIMES_FILE = `// Una cuenta pesada: cuántos primos hay hasta ahí.
// No sabe quién la llama: sirve en los dos hilos.
export ${COUNT_PRIMES}`;
export const PRIMES_WORKER_OF_FILE = `import { contarPrimos } from './primos.js';

// Recibe hasta dónde contar y contesta cuántos hay.
addEventListener('message', ({ data: hasta }) => {
  postMessage(contarPrimos(hasta));
});`;

const NUMBER = { '(hasta)': '(hasta: number)' };
export const PRIMES_WORKER_ANGULAR = typed('primos.worker.js', PRIMES_WORKER, NUMBER);
export const PRIMES_FILE_ANGULAR = typed('primos.js', PRIMES_FILE, NUMBER);
