/**
 * Lesson 07, passing without copying: transferable objects against the usual copy.
 */
export const TRANSFER_SNIPPETS: Record<string, string> = {
  'transferir.js': `// 64 MB de datos en un ArrayBuffer (bytes en memoria).
const buf = new ArrayBuffer(64 * 1024 * 1024);

// El segundo argumento dice qué se TRANSFIERE: cambia de dueño
// sin copiarse.
worker.postMessage({ buf, mode: 'transfer' }, [buf]);

// Main ya no lo tiene: acá quedó vacío.
console.log(buf.byteLength); // 0

// Un Uint8Array no se transfiere: se transfiere su buffer.
const vista = new Uint8Array(1024);
worker.postMessage({ buf: vista.buffer, mode: 'transfer' }, [vista.buffer]);`,

  'copiar.js': `// Lo normal: sin el segundo argumento, postMessage COPIA los
// 64 MB enteros, y main se queda con los suyos.
const buf = new ArrayBuffer(64 * 1024 * 1024);
worker.postMessage({ buf, mode: 'clone' });

console.log(buf.byteLength); // 67108864: sigue acá`,

  'transfer.worker.js': `// El worker devuelve los datos de la misma forma en que llegaron.
addEventListener('message', ({ data }) => {
  const { buf, mode } = data;
  const lista = mode === 'transfer' ? [buf] : [];
  postMessage({ type: 'result', mode, buffer: buf }, lista);
});`,
};
