/**
 * Lesson 03, sending a message: there and back, and what can travel.
 */
export const ECHO_SNIPPETS: Record<string, string> = {
  'enviar-recibir.js': `// En main: llamo a un worker. Su código está en
// otro archivo, al lado de este.
const worker = new Worker(
  new URL('./eco.worker.js', import.meta.url),
  // Así, en ese archivo se puede usar import.
  { type: 'module' },
);

// La respuesta del worker llega acá.
worker.onmessage = ({ data }) => {
  console.log('Main recibió:', data);
};

// Y así se le manda un mensaje.
worker.postMessage('hola');`,

  'eco.worker.js': `// Corre en su propio hilo: recibe y contesta.
addEventListener('message', ({ data }) => {
  // postMessage también existe acá: va a main.
  postMessage(data.toUpperCase());
});`,

  'que-se-copia.js': `// postMessage manda una COPIA. structuredClone hace
// esa misma copia: se puede probar en la consola.
const original = { texto: 'hola', lista: [1, 2] };
const copia = structuredClone(original);
copia.texto = 'chau';
console.log(original.texto); // sigue diciendo hola

// Una función no se puede copiar, ni un elemento de
// la página: postMessage tira este mismo error.
try {
  structuredClone({ saludar: () => 'hola' });
} catch (error) {
  console.log(error.name); // DataCloneError
}`,
};
