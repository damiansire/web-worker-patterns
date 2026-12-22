/**
 * Lesson 08, one worker for everybody: SharedWorker and its ports.
 */
export const SHARED_WORKER_SNIPPETS: Record<string, string> = {
  'shared-counter.worker.js': `// La cuenta vive acá, UNA sola vez. Cada pestaña que se conecta
// trae un puerto: su propia línea para hablar con el worker.
let count = 0;
const ports = [];

addEventListener('connect', (e) => {
  const port = e.ports[0];
  ports.push(port);
  port.onmessage = ({ data }) => {
    if (data.type === 'inc') count++;
    // Le avisa a TODAS las pestañas conectadas.
    for (const p of ports) p.postMessage({ type: 'state', count });
  };
  port.postMessage({ type: 'hello', count }); // pone al día a la nueva
});`,

  'conectar.js': `// Cada pestaña se conecta al MISMO worker, por su propio puerto.
const worker = new SharedWorker(
  new URL('./shared-counter.worker.js', import.meta.url),
  { type: 'module' },
);
worker.port.onmessage = ({ data }) => mostrar(data.count);
worker.port.postMessage({ type: 'inc' });

// Otra pestaña hace lo mismo y ve el MISMO número: no son dos
// copias sincronizadas, es una sola variable en el worker.`,
};
