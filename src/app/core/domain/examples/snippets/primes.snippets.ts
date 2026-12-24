/**
 * Lesson 04, giving the heavy work away: the same count in a worker and in main.
 */
export const PRIMES_SNIPPETS: Record<string, string> = {
  'primes.worker.js': `import { countPrimesUpTo } from './primes.js';

// Corre en su propio hilo: recibe hasta dónde contar y contesta.
addEventListener('message', ({ data }) => {
  const count = countPrimesUpTo(data.limit); // lo pesado
  postMessage({ type: 'result', count });
});`,

  'en-un-worker.js': `// Con un worker: main queda libre y la página sigue respondiendo
// mientras el cálculo corre en otro hilo.
const worker = new Worker(
  new URL('./primes.worker.js', import.meta.url),
  { type: 'module' },
);

worker.onmessage = ({ data }) => mostrar(data.count);
worker.postMessage({ command: 'compute', limit: 5_000_000 });`,

  'en-main.js': `import { countPrimesUpTo } from './primes.js';

// En main: la MISMA cuenta ocupa el hilo. La página no pinta
// ni atiende clics hasta que termina.
const count = countPrimesUpTo(5_000_000); // acá la página se traba
mostrar(count);`,
};
