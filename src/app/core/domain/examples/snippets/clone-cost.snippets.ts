/**
 * Lesson 15, what copying costs: timing a real round trip with growing data.
 */
export const CLONE_COST_SNIPPETS: Record<string, string> = {
  'clone-cost.worker.js': `// Devuelve los datos TAL CUAL, sin trabajar: así lo que se mide
// es solo la copia, de ida y de vuelta.
addEventListener('message', ({ data }) => {
  postMessage({ id: data.id, datos: data.datos });
});`,

  'medir.js': `// Cuánto tardan los datos en ir al worker y volver.
function medir(datos) {
  return new Promise((resolve) => {
    const inicio = performance.now();
    worker.onmessage = (e) => {
      void e.data; // la copia de vuelta se termina de pagar al leerla
      resolve(performance.now() - inicio);
    };
    worker.postMessage({ id: 1, datos });
  });
}

// Cada vez más datos: de ahí sale la curva.
for (const size of [500, 1000, 2000, 4000, 8000]) {
  console.log(size, await medir(crearDatos(size, 3)));
}`,

  'crear-datos.js': `// size: cuántos registros. depth: cuántos objetos hay uno adentro
// del otro en cada registro. Más niveles, más objetos para copiar.
function crearDatos(size, depth) {
  return Array.from({ length: size }, (_, i) => {
    let nodo = { i, v: i * 2, label: 'item-' + i };
    for (let nivel = 0; nivel < depth; nivel++) nodo = { nivel, nodo };
    return nodo;
  });
}`,
};
