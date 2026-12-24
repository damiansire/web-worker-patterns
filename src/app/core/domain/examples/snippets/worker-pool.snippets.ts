import { PRIMES_WORKER } from './count-primes.snippet';

/**
 * Lesson 10, a team of workers: a few of them, reused for many boxes.
 */
export const WORKER_POOL_SNIPPETS: Record<string, string> = {
  'pool.js': `// 24 cajas. Cada una es una cuenta: primos hasta ese número.
const cajas = Array.from({ length: 24 }, (_, i) => 200_000 * (1 + (i % 3)));

// Un equipo (pool) de 4 workers: nacen una vez y se usan muchas.
const equipo = Array.from({ length: 4 }, () => new Worker(
  new URL('./primos.worker.js', import.meta.url),
  { type: 'module' },
));

// Quién hace cada una lo reparte main.
function darleOtra(worker) {
  const caja = cajas.shift();
  if (!caja) return; // no queda ninguna: descansa
  worker.onmessage = ({ data }) => {
    console.log('Hasta', caja, 'hay', data, 'primos');
    darleOtra(worker); // terminó: agarra otra
  };
  worker.postMessage(caja);
}

for (const worker of equipo) darleOtra(worker);`,

  'primos.worker.js': PRIMES_WORKER,

  'sin-pool.js': `// Lo que conviene evitar: un worker nuevo por caja. Nacer lleva
// tiempo y memoria, y acá se paga 24 veces.
const cajas = Array.from({ length: 24 }, (_, i) => 200_000 * (1 + (i % 3)));

for (const caja of cajas) {
  const worker = new Worker(
    new URL('./primos.worker.js', import.meta.url),
    { type: 'module' },
  );
  worker.onmessage = ({ data }) => {
    console.log('Hasta', caja, 'hay', data, 'primos');
    worker.terminate();
  };
  worker.postMessage(caja);
}`,
};
