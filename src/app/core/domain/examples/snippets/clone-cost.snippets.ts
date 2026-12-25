/**
 * Lesson 15, what copying costs: timing `postMessage` with the same data, whole and in pieces.
 */
export const CLONE_COST_SNIPPETS: Record<string, string> = {
  'medir.js': `const worker = new Worker(
  new URL('./copia.worker.js', import.meta.url),
  { type: 'module' },
);

// El mismo texto, entero o en muchos objetos.
function armarCaja(megas, pedazos) {
  const letras = megas * 1024 * 1024;
  const texto = 'x'.repeat(letras / pedazos);
  return Array.from(
    { length: pedazos },
    (_, i) => ({ i, texto }),
  );
}

// La copia la hace main, adentro de postMessage.
function medir(caja) {
  const inicio = performance.now();
  worker.postMessage(caja);
  return performance.now() - inicio;
}

// Las dos pesan lo mismo: 8 MB.
const entera = medir(armarCaja(8, 1));
const enPedazos = medir(armarCaja(8, 200_000));
console.log('Entera:', entera, 'ms');
console.log('En 200 mil pedazos:', enPedazos, 'ms');`,

  'copia.worker.js': `// Solo avisa que llegó: lo que se mide es la copia.
addEventListener('message', ({ data }) => {
  postMessage(data.length);
});`,
};
