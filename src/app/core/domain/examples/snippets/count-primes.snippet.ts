/**
 * A heavy count, complete: the lessons that give it to a worker show this same file, so what is
 * copied from any of them runs.
 */
export const PRIMES_WORKER = `// Una cuenta pesada: cuántos números primos hay hasta ahí.
function contarPrimos(hasta) {
  let primos = 0;
  for (let n = 2; n <= hasta; n++) {
    let divisor = 2;
    while (divisor * divisor <= n && n % divisor !== 0) divisor++;
    if (divisor * divisor > n) primos++;
  }
  return primos;
}

addEventListener('message', ({ data: hasta }) => {
  postMessage(contarPrimos(hasta));
});`;
