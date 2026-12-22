/**
 * Lesson 06, letting a worker go: start it, follow it and stop it.
 */
export const LIFECYCLE_SNIPPETS: Record<string, string> = {
  'lifecycle.worker.js': `// Una tarea larga: avanza por pasos y cuenta por dónde va.
addEventListener('message', ({ data }) => {
  let step = 0;
  const avanzar = () => {
    step++;
    postMessage({ type: 'progress', step, steps: data.steps });
    if (step < data.steps) setTimeout(avanzar, 350);
    else close(); // terminó: el worker se cierra solo
  };
  setTimeout(avanzar, 350);
});`,

  'empezar.js': `// Main crea el worker y sigue su avance.
const worker = new Worker(
  new URL('./lifecycle.worker.js', import.meta.url),
  { type: 'module' },
);

worker.onmessage = ({ data }) => mostrarPaso(data.step, data.steps);
worker.postMessage({ command: 'start', steps: 10 });`,

  'terminar.js': `// terminate() corta al worker AL INSTANTE, a mitad de lo que esté
// haciendo. El trabajo pendiente se pierde.
worker.terminate();

// Un worker terminado no se vuelve a usar: hay que crear otro.
worker = new Worker(
  new URL('./lifecycle.worker.js', import.meta.url),
  { type: 'module' },
);`,
};
