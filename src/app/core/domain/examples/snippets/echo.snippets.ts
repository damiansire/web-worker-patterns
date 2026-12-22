/**
 * Lesson 03, sending a message: both directions of postMessage, and what gets copied.
 */
export const ECHO_SNIPPETS: Record<string, string> = {
  'echo.worker.js': `// Corre en su propio hilo. Recibe un mensaje y contesta.
addEventListener('message', ({ data }) => {
  const { id, text } = data;
  // postMessage también existe acá: le manda la respuesta a main.
  postMessage({ id, text: text.toUpperCase(), length: text.length });
});`,

  'enviar-recibir.js': `// En main: se crea el worker, se lo escucha y se le habla.
const worker = new Worker(
  new URL('./echo.worker.js', import.meta.url),
  { type: 'module' },
);

// La respuesta del worker llega acá.
worker.onmessage = ({ data }) => {
  console.log('main recibió:', data);
};

// Y así se le manda un mensaje.
worker.postMessage({ id: 1, text: 'hola' });`,

  'que-se-copia.js': `// postMessage COPIA los datos (structured clone): el worker recibe
// una copia, no el original. Para mensajes chicos alcanza. Para datos
// grandes está la lección «Pasar sin copiar».
worker.postMessage({ user: { name: 'Ada' }, items: [1, 2, 3] });

// Esto NO se puede copiar y tira DataCloneError:
// worker.postMessage({ fn: () => 1 }); // funciones, nodos del DOM

// Una instancia de clase llega como objeto común, sin sus métodos.`,
};
