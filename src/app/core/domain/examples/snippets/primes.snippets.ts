import { PRIMES_FILE, PRIMES_WORKER_OF_FILE } from './count-primes.snippet';

/**
 * Lesson 04, giving the heavy work away: the same count in a worker and in main.
 */
export const PRIMES_SNIPPETS: Record<string, string> = {
  'en-un-worker.js': `// Main le pasa la cuenta al worker y queda libre:
// la página sigue contestando.
const worker = new Worker(
  new URL('./primos.worker.js', import.meta.url),
  { type: 'module' },
);
worker.onmessage = ({ data }) =>
  console.log('El worker contó', data);

worker.postMessage(5_000_000);`,

  'en-main.js': `import { contarPrimos } from './primos.js';

// La MISMA cuenta en main: hasta que termina, la
// página no dibuja ni atiende un solo clic.
console.log('Main contó', contarPrimos(5_000_000));`,

  'primos.worker.js': PRIMES_WORKER_OF_FILE,

  'primos.js': PRIMES_FILE,
};
