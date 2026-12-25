/** The two painters are the same file but for how they choose the brick. */
const painter = (loop: string) => `addEventListener('message', ({ data }) => {
  const { memoria, quien } = data;
  const pared = new Int32Array(memoria); // la misma
  for (let i = 0; i < 12; i++) {
${loop}
  }
});

// Un trabajo que lleva un ratito.
function pintar() {
  const fin = Date.now() + Math.random() * 50;
  while (Date.now() < fin);
}`;

/**
 * Lesson 12, two painters and one wall: SharedArrayBuffer, Atomics and the permission they need.
 */
export const SHARED_MEMORY_SNIPPETS: Record<string, string> = {
  'main.js': `// Una memoria que ven todos los hilos: 25 números.
// Son los 24 ladrillos y, al final, cuál sigue.
const memoria = new SharedArrayBuffer(25 * 4);
const pared = new Int32Array(memoria);

for (const quien of [1, 2]) {
  // Probá con sin-turnos.worker.js: se pisan.
  const pintor = new Worker(
    new URL('./con-turnos.worker.js', import.meta.url),
    { type: 'module' },
  );
  // No se copia: les llega la misma memoria.
  pintor.postMessage({ memoria, quien });
}

// Nadie le avisa a main cómo va: mira la memoria.
setInterval(() => console.log(...pared), 500);`,

  'sin-turnos.worker.js': painter(`    const ladrillo = pared[24]; // mira cuál sigue
    pintar(); // mientras, el otro elige el mismo
    pared[ladrillo] = quien;
    pared[24]++; // recién acá lo anota`),

  'con-turnos.worker.js': painter(`    // Mira cuál sigue y lo anota de una sola vez:
    // el otro no se puede meter en el medio.
    const ladrillo = Atomics.add(pared, 24, 1);
    pintar();
    pared[ladrillo] = quien;`),

  'cabeceras.txt': `# Por seguridad, SharedArrayBuffer solo existe si
# el servidor manda la página con estas cabeceras:
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp

# Para saber si están, en la consola:
# crossOriginIsolated === true`,
};
