/**
 * Lesson 05, when something fails: what main finds out, and how to tell it from inside.
 */
export const RISKY_SNIPPETS: Record<string, string> = {
  'en-main.js': `const worker = new Worker(
  new URL('./leer-json.worker.js', import.meta.url),
  { type: 'module' },
);

// La tarea salió bien.
worker.onmessage = ({ data }) =>
  console.log('Tiene', data, 'claves');

// Falló, y nadie lo atrapó adentro del worker. La
// página no se rompe y el worker sigue vivo.
worker.onerror = (e) => {
  e.preventDefault(); // ya me ocupé
  // Si el archivo no cargó, llega sin mensaje.
  console.log('Falló:', e.message ?? 'no cargó');
};

worker.postMessage('{roto'); // dispara onerror
worker.postMessage('{"nombre": "Ana"}'); // y anda

// Ojo: una promesa rechazada sin catch adentro del
// worker NO llega a onerror.`,

  'leer-json.worker.js': `// Una tarea que puede fallar. No la envuelve en un
// try/catch: si falla, el error le llega a main.
addEventListener('message', ({ data }) => {
  const objeto = JSON.parse(data); // puede fallar
  const claves = Object.keys(objeto);
  postMessage(claves.length);
});`,

  'atrapar-adentro.worker.js': `// La alternativa: atrapar el error ADENTRO y
// contarlo en un mensaje común. Así main sabe qué
// tarea falló.
addEventListener('message', ({ data }) => {
  try {
    const claves = Object.keys(JSON.parse(data));
    postMessage(claves.length);
  } catch (error) {
    postMessage({ data, error: String(error) });
  }
});`,
};
