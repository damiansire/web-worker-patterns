/**
 * Work with nothing to show for it, and as much for whoever does it: so many turns. It is what the
 * closed boxes of lessons 09 and 10 have inside. It leans on nothing outside its own body: the
 * tests with real threads send them its text.
 */
export function work(turns: number): number {
  let mix = 1;
  for (let i = 0; i < turns; i++) mix = (Math.imul(mix, 1664525) + 1013904223) | 0;
  return mix;
}

/** Enough to stop on time, and few enough looks at the clock for them to weigh nothing. */
const TURNS = 20_000;

/** How many turns fit in `ms` here. `now` can be injected so the tests do not spin for real. */
export function turnsIn(ms: number, now: () => number = () => performance.now()): number {
  const start = now();
  let turns = 0;
  do {
    work(TURNS);
    turns += TURNS;
  } while (now() - start < ms);
  return turns;
}
