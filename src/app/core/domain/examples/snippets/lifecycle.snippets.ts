/**
 * Lesson 06, letting a worker go: start it, follow it and stop it.
 */
export const LIFECYCLE_SNIPPETS: Record<string, string> = {
  'en-main.js': `let worker;

function empezar() {
  cortar(); // por si había otro trabajando
  worker = new Worker(
    new URL('./tarea.worker.js', import.meta.url),
    { type: 'module' },
  );
  worker.onmessage = ({ data }) =>
    console.log('Va por el paso', data);
  worker.postMessage(10);
}

function cortar() {
  // AL INSTANTE: lo que estaba haciendo se pierde.
  worker?.terminate();
  // No se vuelve a usar: empezar() crea otro.
  worker = undefined;
}

empezar();
setTimeout(cortar, 3000); // a los 3 segundos`,

  'tarea.worker.js': `// Un pedazo del trabajo: 700 ms de cuentas.
function trabajar() {
  const fin = performance.now() + 700;
  while (performance.now() < fin);
}

// Una tarea larga: en cada paso avisa por dónde va.
// Metido en este bucle, no puede leer otro mensaje.
addEventListener('message', ({ data: pasos }) => {
  for (let paso = 1; paso <= pasos; paso++) {
    trabajar();
    postMessage(paso);
  }
  close(); // terminó: el worker se cierra solo
});`,
};
