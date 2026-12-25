/**
 * Lesson 07, copied or given: loose objects can only be copied, a block of memory can be given.
 */
export const TRANSFER_SNIPPETS: Record<string, string> = {
  'en-main.js': `const worker = new Worker(
  new URL('./transfer.worker.js', import.meta.url),
  { type: 'module' },
);

// Miles de objetos sueltos solo se pueden copiar.
// Los copia main, y mientras tanto no contesta.
worker.postMessage(cositas);

// Con una lista al final se dan (se transfieren):
// cambian de dueño sin copiarse. Sueltas, da error.
// worker.postMessage(cositas, [cositas]);

// En una sola caja sí: sale en el acto.
const caja = juntar(cositas);
worker.postMessage(caja, [caja]);
console.log(caja.byteLength); // 0: ya no es de main

// ¿Main la va a usar después? Entonces se copia.
worker.postMessage(foto);
pintarBigotes(foto); // la del worker sigue igual

// Un bloque de memoria (un ArrayBuffer), con un
// número por cosita.
function juntar(cositas) {
  const numeros = new Uint8Array(cositas.length);
  for (let i = 0; i < cositas.length; i++) {
    numeros[i] = cositas[i].color;
  }
  return numeros.buffer;
}`,

  'transfer.worker.js': `addEventListener('message', ({ data }) => {
  console.log('Llegó', data);

  // Si main la necesita de vuelta, se la da igual:
  // postMessage(data, [data]);
});`,
};
