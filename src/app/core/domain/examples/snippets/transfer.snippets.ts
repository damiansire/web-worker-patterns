/**
 * Lesson 07, passing without copying: transferable objects against the usual copy.
 */
export const TRANSFER_SNIPPETS: Record<string, string> = {
  'en-main.js': `const worker = new Worker(
  new URL('./transfer.worker.js', import.meta.url),
  { type: 'module' },
);
worker.onmessage = ({ data }) =>
  console.log('El worker tiene ' + data.bytes + ' bytes');

// 64 MB de datos en un ArrayBuffer (bytes en memoria).
const box = new ArrayBuffer(64 * 1024 * 1024);

// COPIAR es lo normal. La copia la hace main, acá mismo,
// y se queda con la suya.
worker.postMessage({ box });
console.log(box.byteLength); // 67108864: sigue acá

// DAR (transferir): la lista del final dice qué cambia de dueño.
// No se copia nada.
worker.postMessage({ box }, [box]);
console.log(box.byteLength); // 0: ya no es de main`,

  'transfer.worker.js': `let box; // la que tiene el worker

addEventListener('message', ({ data }) => {
  box = data.box;
  postMessage({ bytes: box.byteLength });
});`,
};
