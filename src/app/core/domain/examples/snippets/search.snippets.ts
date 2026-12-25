/**
 * Lesson 11, a search box that asks a worker on every letter: all the searches, or only the last.
 */
export const SEARCH_SNIPPETS: Record<string, string> = {
  'una-por-letra.js': `const worker = new Worker(
  new URL('./buscar.worker.js', import.meta.url),
  { type: 'module' },
);
worker.onmessage = ({ data }) =>
  console.log(data.texto, data.hallados);

const campo = document.querySelector('input');

// Cada letra es un pedido. postMessage no espera:
// se juntan en la fila del worker, que los hace en
// orden. De esa fila no se puede sacar ninguno.
campo.addEventListener('input', () => {
  worker.postMessage(campo.value);
});`,

  'solo-la-ultima.js': `const worker = new Worker(
  new URL('./buscar.worker.js', import.meta.url),
  { type: 'module' },
);
const campo = document.querySelector('input');

let ocupado = false;
let guardado = null; // uno solo: el más nuevo

campo.addEventListener('input', () => {
  // Mientras busca, el pedido espera acá, en main.
  // Si llega otro, ocupa su lugar.
  if (ocupado) guardado = campo.value;
  else pedir(campo.value);
});

worker.onmessage = ({ data }) => {
  console.log(data.texto, data.hallados);
  ocupado = false;
  if (guardado !== null) pedir(guardado);
};

function pedir(texto) {
  worker.postMessage(texto);
  ocupado = true;
  guardado = null;
}`,

  'buscar.worker.js': `// La lista de verdad es larguísima.
const COSAS = ['nube', 'nave', 'nariz', 'naranja'];

// Hace un pedido por vez, en orden de llegada.
addEventListener('message', ({ data: texto }) => {
  const hallados = COSAS.filter((cosa) =>
    cosa.startsWith(texto),
  );
  postMessage({ texto, hallados });
});`,
};
