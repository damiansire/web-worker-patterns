/**
 * Lesson 15, what copying costs: timing `postMessage` with the same data, whole and in pieces.
 */
export const CLONE_COST_SNIPPETS: Record<string, string> = {
  'medir.js': `const worker = new Worker(
  new URL('./clone-cost.worker.js', import.meta.url),
  { type: 'module' },
);

// El mismo texto, entero o cortado en muchos objetos.
function armarCaja(megas, pedazos) {
  const texto = 'x'.repeat((megas * 1024 * 1024) / pedazos);
  return Array.from({ length: pedazos }, (_, i) => ({ i, texto }));
}

// La copia se hace acá adentro, en postMessage: la hace main.
function medir(caja) {
  const inicio = performance.now();
  worker.postMessage(caja);
  return performance.now() - inicio;
}

console.log('1 pedazo:', medir(armarCaja(8, 1)), 'ms');
console.log('200 mil:', medir(armarCaja(8, 200_000)), 'ms');`,

  'clone-cost.worker.js': `// Solo avisa que llegó: lo que se mide es la copia.
addEventListener('message', ({ data }) => {
  postMessage(data.length);
});`,
};
