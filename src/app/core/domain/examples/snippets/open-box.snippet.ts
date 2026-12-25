/** The worker of the lessons about teams: what matters of a box is only how much work it brings. */
export const BOXES_WORKER = `// Un trabajo de mentira: dar vueltas. Cuanto más
// pesa la caja, más vueltas trae.
function abrir(peso) {
  let suma = 0;
  for (let i = 0; i < peso * 20_000_000; i++) {
    suma += i % 7;
  }
  return suma;
}

addEventListener('message', ({ data: peso }) => {
  postMessage(abrir(peso));
});`;
