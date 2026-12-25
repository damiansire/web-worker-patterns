import { BOXES_WORKER } from './open-box.snippet';

/** The boxes of the lesson. */
const BOXES = `const cajas = [5, 1, 5, 1, 5, 5, 1, 1];`;

const TEAM = `const crear = () => new Worker(
  new URL('./cajas.worker.js', import.meta.url),
  { type: 'module' },
);
const equipo = Array.from({ length: 4 }, crear);`;

/**
 * Lesson 10, a team of workers: whoever ends takes the next box of the line, or each one was
 * given its own beforehand.
 */
export const WORKER_POOL_SNIPPETS: Record<string, string> = {
  'pool.js': `// Lo que pesa cada caja: las de 5 traen cinco veces
// más trabajo que las de 1.
${BOXES}

// Un equipo (pool) de 4 workers: nacen una vez y se
// usan para todas.
${TEAM}

// La fila es la lista: el que termina saca una.
function darleOtra(worker) {
  const caja = cajas.shift();
  if (!caja) return; // no queda ninguna: descansa
  worker.onmessage = () => {
    console.log('Lista una de', caja);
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
  worker.onmessage = () => console.log('Una menos');
}

cajas.forEach((caja, i) => {
  // Al 1, al 2, al 3, al 4, y otra vez al 1.
  const worker = equipo[i % equipo.length];
  // Si está ocupado, la caja lo espera a él: aunque
  // haya otro libre, no la puede agarrar.
  worker.postMessage(caja);
});`,

  'cajas.worker.js': BOXES_WORKER,
};
