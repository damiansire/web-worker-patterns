/**
 * Lesson 11, not flooding the worker: sending everything at once against a small window.
 */
export const BACKPRESSURE_SNIPPETS: Record<string, string> = {
  'todo-junto.js': `// Mandar todo junto. postMessage no espera ni avisa si el worker
// no da abasto: los mensajes se amontonan en SU fila.
for (const tarea of tareas) {
  worker.postMessage({ command: 'compute', limit: tarea.limit });
}
// El worker hace de a una: las otras 39 esperan adentro, y desde
// main ya no se pueden cancelar ni cambiar de orden.`,

  'de-a-poco.js': `// De a poco (backpressure): como mucho 3 tareas mandadas y sin
// contestar. Llega una respuesta, sale la próxima.
const MAXIMO = 3;
let mandadas = 0;
let i = 0;

function mandar() {
  while (mandadas < MAXIMO && i < tareas.length) {
    worker.postMessage({ command: 'compute', limit: tareas[i++].limit });
    mandadas++;
  }
}

worker.onmessage = () => {
  mandadas--;
  mandar();
};
mandar();
// Lo que falta espera en main, donde todavía se puede descartar.`,
};
