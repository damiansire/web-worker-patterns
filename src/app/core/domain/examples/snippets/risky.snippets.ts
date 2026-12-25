/**
 * Lesson 05, when something fails: what main finds out by itself, and the clock for the rest.
 */
export const RISKY_SNIPPETS: Record<string, string> = {
  'en-main.js': `let worker = contratar();
let reloj;

function contratar() {
  const nuevo = new Worker(
    new URL('./cajas.worker.js', import.meta.url),
    { type: 'module' },
  );
  nuevo.onmessage = ({ data }) => {
    console.log(data);
    // Avisó que sigue: el reloj vuelve a cero.
    if (data === 'mitad') esperar();
    else clearTimeout(reloj);
  };
  // Falló, y nadie lo atrapó adentro del worker. La
  // página no se rompe y el worker sigue vivo.
  nuevo.onerror = (e) => {
    e.preventDefault(); // ya me ocupé
    clearTimeout(reloj);
    // Si el archivo no cargó, llega sin mensaje.
    console.log('Falló:', e.message ?? 'no cargó');
  };
  return nuevo;
}

// 2,5 s sin noticias: lo despido y llamo a otro.
function esperar() {
  clearTimeout(reloj);
  reloj = setTimeout(() => {
    worker.terminate();
    worker = contratar();
  }, 2500);
}

worker.postMessage('{"hasta": 2000000000}');
esperar();

// Probá también con las otras dos cajas:
// '{"hasta' está cortada, y dispara onerror.
// '{"hasta": -1}' no termina nunca.`,

  'cajas.worker.js': `// Cuenta hasta el número que le pidan. Si leer la
// caja falla, no lo atrapa: el error va a main.
addEventListener('message', ({ data }) => {
  const { hasta } = JSON.parse(data);
  const mitad = Math.floor(hasta / 2);
  // Con un número negativo, no llega nunca.
  for (let i = 0; i !== hasta; i++) {
    if (i === mitad) postMessage('mitad');
  }
  postMessage('listo');
});`,

  'atrapar-adentro.worker.js': `// La alternativa: atrapar el error ADENTRO y
// contarlo en un mensaje común. Así main sabe qué
// tarea falló. Un bucle sin fin no es un error: ese
// no se atrapa, y hace falta el reloj.
addEventListener('message', ({ data }) => {
  try {
    const { hasta } = JSON.parse(data);
    for (let i = 0; i !== hasta; i++);
    postMessage('listo');
  } catch (error) {
    postMessage({ data, error: String(error) });
  }
});`,
};
