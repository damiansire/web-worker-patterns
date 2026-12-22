/**
 * Lesson 05, when something fails: how a worker error reaches main.
 */
export const RISKY_SNIPPETS: Record<string, string> = {
  'risky.worker.js': `// Una tarea que puede fallar. No la envuelve en try/catch: si falla,
// el error le llega a main.
addEventListener('message', ({ data }) => {
  const objeto = JSON.parse(data.json); // puede tirar SyntaxError
  postMessage({ id: data.id, keys: Object.keys(objeto).length });
});`,

  'en-main.js': `const worker = new Worker(
  new URL('./risky.worker.js', import.meta.url),
  { type: 'module' },
);

// 1) onmessage: el resultado, cuando la tarea sale bien.
worker.onmessage = ({ data }) => mostrar(data.keys + ' claves');

// 2) onerror: el error que nadie atrapó adentro del worker.
//    La página no se rompe y el worker sigue vivo.
worker.onerror = (e) => {
  e.preventDefault(); // ya lo manejamos: que no salga en la consola
  // Si el archivo del worker no cargó, el evento llega sin mensaje.
  mostrarError(e.message ?? 'el worker no cargó');
};

worker.postMessage({ id: 1, json: '{roto' }); // dispara onerror

// Ojo: una promesa rechazada sin catch adentro del worker
// NO llega a onerror.`,

  'atrapar-adentro.worker.js': `// La alternativa: atrapar el error ADENTRO del worker y contarlo
// con un mensaje común. Así main sabe qué tarea falló.
addEventListener('message', ({ data }) => {
  try {
    const objeto = JSON.parse(data.json);
    postMessage({ id: data.id, keys: Object.keys(objeto).length });
  } catch (err) {
    postMessage({ id: data.id, error: String(err) });
  }
});`,
};
