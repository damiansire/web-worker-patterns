import { PRIMES_WORKER } from './count-primes.snippet';

/**
 * Lesson 11, not flooding the worker: sending everything at once against a small window.
 */
export const BACKPRESSURE_SNIPPETS: Record<string, string> = {
  'todo-junto.js': `const worker = new Worker(
  new URL('./primos.worker.js', import.meta.url),
  { type: 'module' },
);
worker.onmessage = ({ data }) =>
  console.log('Hay', data, 'primos');

// Cada pedido dice hasta dónde contar primos.
const pedidos = [];
for (let i = 0; i < 39; i++) pedidos.push(400_000);

// postMessage no espera ni avisa: los mensajes se
// amontonan en la fila del worker.
for (const pedido of pedidos) {
  worker.postMessage(pedido);
}

// Esto es urgente, y va último: lo que ya se mandó
// no se puede sacar de la fila ni cambiar de orden.
worker.postMessage(100);`,

  'de-a-poco.js': `// De a poco (backpressure): nunca más de 3 pedidos
// sin contestar.
const MAXIMO = 3;
const pedidos = [];
for (let i = 0; i < 39; i++) pedidos.push(400_000);
let sinContestar = 0;

const worker = new Worker(
  new URL('./primos.worker.js', import.meta.url),
  { type: 'module' },
);
worker.onmessage = ({ data }) => {
  console.log('Hay', data, 'primos');
  sinContestar--;
  mandar(); // contestó uno: sale el próximo
};

function mandar() {
  while (sinContestar < MAXIMO && pedidos.length) {
    worker.postMessage(pedidos.shift());
    sinContestar++;
  }
}
mandar();

// Lo que falta todavía lo tiene main: esto es
// urgente y va primero.
pedidos.unshift(100);`,

  'primos.worker.js': PRIMES_WORKER,
};
