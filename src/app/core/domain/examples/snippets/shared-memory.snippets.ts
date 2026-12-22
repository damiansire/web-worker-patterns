/**
 * Lesson 12, shared memory: SharedArrayBuffer, Atomics and the headers they need.
 */
export const SHARED_MEMORY_SNIPPETS: Record<string, string> = {
  'en-main.js': `// Una memoria que ven los dos hilos. No se copia ni se transfiere.
const memoria = new SharedArrayBuffer(4); // 4 bytes: un número
const vista = new Int32Array(memoria);
worker.postMessage({ command: 'start', memoria });

// Main LEE esa memoria cuando quiere, sin recibir mensajes.
setInterval(() => mostrar(Atomics.load(vista, 0)), 30);`,

  'contador.worker.js': `// El worker ESCRIBE en la misma memoria. No le manda nada a main.
addEventListener('message', ({ data }) => {
  const vista = new Int32Array(data.memoria);
  // Atomics suma sin que otro hilo se meta en el medio.
  setInterval(() => Atomics.add(vista, 0, 1), 60);
});`,

  'cabeceras.txt': `# Por seguridad, SharedArrayBuffer solo existe si el servidor
# manda la página con estas dos cabeceras:
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp

# Para comprobarlo en la consola: crossOriginIsolated === true`,
};
