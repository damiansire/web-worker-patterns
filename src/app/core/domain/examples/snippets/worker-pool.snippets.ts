import { PRIMES_WORKER } from './count-primes.snippet';

/**
 * Lesson 10, a team of workers: a few of them, reused for many boxes.
 */
export const WORKER_POOL_SNIPPETS: Record<string, string> = {
  'pool.js': `// 24 cajas: cada una dice hasta dónde contar.
const cajas = Array(8)
  .fill([200_000, 400_000, 600_000])
  .flat();

// Un equipo (pool) de 4 workers: nacen una vez y se
// usan muchas.
const crear = () => new Worker(
  new URL('./primos.worker.js', import.meta.url),
  { type: 'module' },
);
const equipo = Array.from({ length: 4 }, crear);

// Quién hace cada una lo reparte main.
function darleOtra(worker) {
  const caja = cajas.shift();
  if (!caja) return; // no queda ninguna: descansa
  worker.onmessage = ({ data }) => {
    console.log(data, 'primos hasta', caja);
    darleOtra(worker); // terminó: agarra otra
  };
  worker.postMessage(caja);
}

for (const worker of equipo) darleOtra(worker);`,

  'primos.worker.js': PRIMES_WORKER,

  'sin-pool.js': `// Lo que conviene evitar: un worker nuevo por caja.
// Nacer lleva tiempo y memoria, y se paga 24 veces.
const cajas = Array(8)
  .fill([200_000, 400_000, 600_000])
  .flat();

for (const caja of cajas) {
  const worker = new Worker(
    new URL('./primos.worker.js', import.meta.url),
    { type: 'module' },
  );
  worker.onmessage = ({ data }) => {
    console.log(data, 'primos hasta', caja);
    worker.terminate();
  };
  worker.postMessage(caja);
}`,
};
