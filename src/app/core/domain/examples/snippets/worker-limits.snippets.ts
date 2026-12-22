/**
 * Lesson 09, not enough hands: more workers than cores do not run in parallel.
 */
export const WORKER_LIMITS_SNIPPETS: Record<string, string> = {
  'cuantos-nucleos.js': `// Cuántos hilos puede correr tu procesador a la vez. Es una pista:
// el navegador puede informar menos.
const nucleos = navigator.hardwareConcurrency; // por ejemplo, 8

// Con más workers que núcleos no hay más manos: se turnan.`,

  'medir-workers.js': `// Corre k workers a la vez, todos con el mismo trabajo, y mide
// cuánto tardan en terminar TODOS.
function correr(limit) {
  return new Promise((listo) => {
    const worker = new Worker(
      new URL('./primes.worker.js', import.meta.url),
      { type: 'module' },
    );
    worker.onmessage = () => {
      worker.terminate();
      listo();
    };
    worker.postMessage({ command: 'compute', limit });
  });
}

async function medir(k, limit) {
  const inicio = performance.now();
  await Promise.all(Array.from({ length: k }, () => correr(limit)));
  return performance.now() - inicio;
}`,
};
