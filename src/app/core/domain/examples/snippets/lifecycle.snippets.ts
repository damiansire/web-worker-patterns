/**
 * Lesson 06, letting a worker go: start it, follow it and stop it.
 */
export const LIFECYCLE_SNIPPETS: Record<string, string> = {
  'lifecycle.worker.js': `// Un pedazo del trabajo: hace cuentas durante 700 ms.
const trabajar = () => {
  const fin = performance.now() + 700;
  while (performance.now() < fin) Math.sqrt(Math.random());
};

// Una tarea larga: avanza por pasos y cuenta por dónde va.
// Metido en este bucle, el worker no puede leer otro mensaje.
addEventListener('message', ({ data }) => {
  for (let step = 1; step <= data.steps; step++) {
    trabajar();
    postMessage({ step, steps: data.steps });
  }
  close(); // terminó: el worker se cierra solo
});`,

  'en-main.js': `let worker;

function empezar() {
  cortar(); // por si había otro trabajando
  worker = new Worker(
    new URL('./lifecycle.worker.js', import.meta.url),
    { type: 'module' },
  );
  worker.onmessage = ({ data }) =>
    console.log('paso ' + data.step + ' de ' + data.steps);
  worker.postMessage({ steps: 10 });
}

function cortar() {
  // AL INSTANTE, a mitad de lo que esté haciendo: eso se pierde.
  worker?.terminate();
  // Terminado no se vuelve a usar: empezar() crea otro.
  worker = undefined;
}

empezar();
setTimeout(cortar, 3000); // a los 3 segundos, se corta`,
};
