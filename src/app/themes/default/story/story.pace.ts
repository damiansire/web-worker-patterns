/**
 * The pace of the talk: how long a line stays, and a clock that can be stopped. The talk moves on
 * by itself, so whoever needs to stop has to be able to: with the pause button, or because the tab
 * was hidden. Pure logic: the tests run it with fake timers.
 */

/** A calm reading speed: one second to find the bubble and a third of a second per word. */
export function readingMs(text: string): number {
  return 1000 + text.trim().split(/\s+/).length * 330;
}

export interface Pace {
  /** Resolves after `ms` of the talk running: the time spent on pause doesn't count. */
  wait(ms: number): Promise<void>;
  /** Resolves when `text` had time to be read, or before, if the player says so (`skip`). */
  read(text: string): Promise<void>;
  /** The line was already read: go on. Not one that nobody could have seen yet. */
  skip(): void;
  pause(): void;
  /** Goes on where it was. With `again`, the line that was being read gets all its time back. */
  resume(again?: boolean): void;
  /** Whatever was waiting never goes on: the screen is gone, or the level starts over. */
  stop(): void;
}

/** The second click of a double one comes sooner than this: it was for the line before. */
const SEEN_MS = 300;

interface Waiting {
  born: number;
  all: number;
  left: number;
  since: number;
  timer: ReturnType<typeof setTimeout> | 0;
  reading: boolean;
  done: () => void;
}

export function createPace(now: () => number = () => performance.now()): Pace {
  const waiting = new Set<Waiting>();
  let paused = false;

  const finish = (w: Waiting) => {
    clearTimeout(w.timer);
    if (waiting.delete(w)) w.done();
  };
  const run = (w: Waiting) => {
    w.since = now();
    w.timer = setTimeout(() => finish(w), w.left);
  };
  const hold = (ms: number, reading: boolean) =>
    new Promise<void>((done) => {
      const at = now();
      const w: Waiting = { born: at, all: ms, left: ms, since: at, timer: 0, reading, done };
      waiting.add(w);
      if (!paused) run(w);
    });

  return {
    wait: (ms) => hold(ms, false),
    read: (text) => hold(readingMs(text), true),
    skip() {
      for (const w of [...waiting]) if (w.reading && now() - w.born >= SEEN_MS) finish(w);
    },
    pause() {
      if (paused) return;
      paused = true;
      for (const w of waiting) {
        clearTimeout(w.timer);
        w.left = Math.max(0, w.left - (now() - w.since));
      }
    },
    resume(again = false) {
      if (!paused) return;
      paused = false;
      for (const w of waiting) {
        if (again && w.reading) w.left = w.all;
        run(w);
      }
    },
    stop() {
      for (const w of waiting) clearTimeout(w.timer);
      waiting.clear();
    },
  };
}
