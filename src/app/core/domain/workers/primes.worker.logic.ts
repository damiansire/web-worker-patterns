/**
 * Lógica pura del worker de cómputo pesado (ejemplo 04), extraída para testearla
 * y para poder reusarla EN EL MAIN (la demo corre exactamente la misma función
 * en los dos lados: en un worker la UI sigue fluida, en el main se congela).
 *
 * Cuenta los primos hasta `limit` por división de prueba: deliberadamente O(n√n)
 * para que el trabajo sea pesado y el congelamiento del main se sienta.
 */
export function countPrimesUpTo(limit: number): number {
  let count = 0;
  for (let n = 2; n <= limit; n++) {
    let isPrime = true;
    for (let d = 2; d * d <= n; d++) {
      if (n % d === 0) {
        isPrime = false;
        break;
      }
    }
    if (isPrime) {
      count += 1;
    }
  }
  return count;
}

/** How often `countPrimesFor` looks at the clock: often enough to stop on time, rarely enough to be free. */
const CHECK_EVERY = 512;

/** A job that was done for a fixed time: how far it got, and how many primes it found on the way. */
export interface TimedCount {
  limit: number;
  count: number;
}

/**
 * Counts primes for `durationMs` and says how far it got. It is how the levels give main and
 * the worker the SAME job on any device: main works for a fixed time, which feels the same on a
 * fast laptop and on a slow phone, and then the worker is asked for that very `limit` with
 * `countPrimesUpTo`. The same job can be done in pieces: each one goes on `from` the limit of the
 * one before. `now` can be injected so the tests do not spin for real.
 */
export function countPrimesFor(
  durationMs: number,
  now: () => number = () => performance.now(),
  from = 1,
): TimedCount {
  const start = now();
  let limit = from;
  let count = 0;
  do {
    for (let i = 0; i < CHECK_EVERY; i++) {
      limit += 1;
      if (hasNoDivisors(limit)) {
        count += 1;
      }
    }
  } while (now() - start < durationMs);
  return { limit, count };
}

// Apart from `countPrimesUpTo` on purpose: the real-worker tests send that function's source to a
// thread, so it cannot lean on anything outside its own body.
function hasNoDivisors(n: number): boolean {
  for (let d = 2; d * d <= n; d++) {
    if (n % d === 0) {
      return false;
    }
  }
  return true;
}
