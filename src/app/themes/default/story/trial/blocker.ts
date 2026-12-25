import { afterNextPaint } from '../../../../core/domain/thread-demo';

/** Once the page is free, the touches it kept take a moment to arrive. */
const TOUCHES_ARRIVE_MS = 60;

const painted = () => new Promise<void>((done) => afterNextPaint(done));

export interface Blocked {
  /** For how long nobody attended the page. */
  ms: number;
  /** What was touched meanwhile. */
  touches: number;
}

/** Blocks the page for real: a job in one go, on main. What is on the screen stays there meanwhile. */
export class Blocker {
  private last = { from: 0, to: 0, touches: 0 };

  async run<T>(work: () => T): Promise<Blocked & { result: T }> {
    await painted();
    await painted();
    const from = performance.now();
    const result = work();
    const to = performance.now();
    this.last = { from, to, touches: 0 };
    await new Promise((done) => setTimeout(done, TOUCHES_ARRIVE_MS));
    return { result, ms: to - from, touches: this.last.touches };
  }

  /** A touch: was it made while the page was blocked? The event carries when it was made. */
  note({ timeStamp }: Event): void {
    const { from, to } = this.last;
    if (timeStamp > from && timeStamp < to) this.last.touches++;
  }
}
