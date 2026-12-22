/**
 * Lesson 10, a team of workers: a few workers reused for many tasks.
 */
export const WORKER_POOL_SNIPPETS: Record<string, string> = {
  'pool.js': `// Un equipo (pool) de 4 workers que se REÚSAN para hacer todas las
// tareas de una cola. Quién hace qué lo reparte main.
const cola = [...tareas];
const equipo = Array.from({ length: 4 }, () => new Worker(
  new URL('./primes.worker.js', import.meta.url),
  { type: 'module' },
));

function siguiente(worker) {
  const tarea = cola.shift();
  if (!tarea) return; // no queda nada: este worker descansa
  worker.onmessage = () => {
    marcarHecha(tarea);
    siguiente(worker); // terminó: agarra otra
  };
  worker.postMessage({ command: 'compute', limit: tarea.limit });
}

equipo.forEach(siguiente);`,

  'sin-pool.js': `// Lo que conviene evitar: un worker nuevo por tarea. Con 24 tareas
// son 24 workers, y crear cada uno cuesta tiempo y memoria.
for (const tarea of tareas) {
  const worker = new Worker(
    new URL('./primes.worker.js', import.meta.url),
    { type: 'module' },
  );
  worker.onmessage = () => {
    marcarHecha(tarea);
    worker.terminate();
  };
  worker.postMessage({ command: 'compute', limit: tarea.limit });
}`,
};
