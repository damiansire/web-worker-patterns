/**
 * Lesson 08, one worker for every tab of the same origin.
 */
export const SHARED_WORKER_SNIPPETS: Record<string, string> = {
  'conectar.js': `// Cada pestaña se conecta al MISMO worker.
const worker = new SharedWorker(
  new URL('./contador.worker.js', import.meta.url),
  { type: 'module' },
);

// Le habla por su puerto: su propia línea.
worker.port.onmessage = ({ data }) =>
  console.log('Van', data);
worker.port.postMessage('sumar');

// Abrí la página en otra pestaña: el número sigue
// donde estaba. No son dos copias, es uno solo.`,

  'contador.worker.js': `// El número vive acá, UNA sola vez. Cada pestaña
// que se conecta trae un puerto: su propia línea.
let total = 0;
const puertos = [];

addEventListener('connect', (e) => {
  const puerto = e.ports[0];
  puertos.push(puerto);
  puerto.onmessage = () => {
    total++;
    // Les avisa a TODAS las pestañas conectadas.
    for (const p of puertos) p.postMessage(total);
  };
  puerto.postMessage(total); // así arranca al día
});`,
};
