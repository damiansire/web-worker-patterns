import { PRIMES_WORKER } from './count-primes.snippet';

/** The boxes of the lesson. It takes about five times longer to count to 600 000 than to 200 000. */
const BOXES = `const cajas = [
  600_000, 200_000, 600_000, 200_000,
  600_000, 600_000, 200_000, 200_000,
];`;

const TEAM = `const crear = () => new Worker(
  new URL('./primos.worker.js', import.meta.url),
  { type: 'module' },
);
const equipo = Array.from({ length: 4 }, crear);`;

/**
 * Lesson 10, a team of workers: whoever ends takes the next box of the line, or each one was
 * given its own beforehand.
 */
export const WORKER_POOL_SNIPPETS: Record<string, string> = {
  'pool.js': `// Cada caja dice hasta dónde contar: las de 600_000
// dan unas cinco veces más trabajo que las otras.
${BOXES}

// Un equipo (pool) de 4 workers: nacen una vez y se
// usan para todas.
${TEAM}

// La fila es la lista: el que termina saca una.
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

  'a-mano.js': `// Repartir de antemano: dos cajas para cada uno,
// sin saber cuánto trabajo trae cada una.
${BOXES}

${TEAM}

for (const worker of equipo) {
  worker.onmessage = (e) => console.log(e.data);
}

cajas.forEach((caja, i) => {
  // Al 1, al 2, al 3, al 4, y otra vez al 1.
  const worker = equipo[i % equipo.length];
  // Si está ocupado, la caja lo espera a él: aunque
  // haya otro libre, no la puede agarrar.
  worker.postMessage(caja);
});`,

  'primos.worker.js': PRIMES_WORKER,
};
