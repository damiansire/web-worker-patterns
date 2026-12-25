/**
 * Two painters and one wall (example 12). The wall is a piece of memory that every thread sees,
 * not a copy: which brick comes next, the one each painter is at, and what each one painted.
 */
export const BRICKS = 24;
export const PAINTERS = 2;

/** Where each thing is in that memory, counted in whole numbers. */
const NEXT = 0;
const AT = 1; // + painter: the brick it is painting, counted from 1; 0 is none
const PAINTED = AT + PAINTERS; // + painter * BRICKS + brick: 1 if it painted it
/** Nobody ever writes here: waiting for it to change is a way of sleeping. */
const NEVER = PAINTED + PAINTERS * BRICKS;

export const WALL_BYTES = (NEVER + 1) * Int32Array.BYTES_PER_ELEMENT;

/**
 * What one painter does: half the wall, brick by brick. It yields whenever time goes by (how
 * much, compared with painting one), and that is where the other one can get in.
 */
export function* paintHalf(wall: Int32Array, painter: number, turns: boolean): Generator<number> {
  for (let i = 0; i < BRICKS / PAINTERS; i++) {
    // With turns it looks at the number and moves it on at once. Without them it moves it on
    // only when it is done: if the other one looks in the meantime, it sees the same brick.
    const brick = turns ? Atomics.add(wall, NEXT, 1) : wall[NEXT];
    Atomics.store(wall, AT + painter, brick + 1);
    yield 1; // paints it
    Atomics.store(wall, PAINTED + painter * BRICKS + brick, 1);
    Atomics.store(wall, AT + painter, 0);
    if (!turns) wall[NEXT]++;
    yield 0.25; // goes for more paint
  }
}

/** How long something takes, in ms: nobody paints two bricks in the same time. */
export function someTime(paceMs: number, share: number): number {
  return paceMs * share * (0.5 + Math.random());
}

/** The thread sleeps for real. Only a worker can: main is not allowed to. */
export function sleep(wall: Int32Array, ms: number): void {
  Atomics.wait(wall, NEVER, 0, ms);
}

/** Somebody who is at a brick, or who already painted it. Painters are counted from 1. */
export interface Hand {
  painter: number;
  done: boolean;
}

/** The wall as it is right now: who is at each brick. Nobody at the end is a brick left out. */
export function readWall(wall: Int32Array): Hand[][] {
  return Array.from({ length: BRICKS }, (_, brick) =>
    Array.from({ length: PAINTERS }, (_, painter) => ({
      painter: painter + 1,
      done: Atomics.load(wall, PAINTED + painter * BRICKS + brick) === 1,
      isAt: Atomics.load(wall, AT + painter) === brick + 1,
    }))
      .filter(({ done, isAt }) => done || isAt)
      .map(({ painter, done }) => ({ painter, done })),
  );
}
