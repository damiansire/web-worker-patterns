import { Injectable, signal } from '@angular/core';
import { WorkerExample } from '../domain/examples/example.model';
import { afterNextPaint } from '../domain/thread-demo';
import { countPrimesUpTo } from '../domain/workers/primes.worker.logic';
import { WorkerHost } from '../domain/workers/worker-host';
import { everyFrame } from '../utils/every-frame';

/** A job, done or in progress: how long it takes, and when the page got to draw meanwhile. */
export interface Run {
  ms: number;
  /** Every frame main drew during the job, counted from its start. */
  frames: readonly number[];
  /** What came out of it: how many primes there are. Not there yet while it works. */
  count?: number;
}

/**
 * Lessons 04 and 13: the SAME job in two places. In main it takes the whole thread, so nothing
 * is drawn until it ends; in a worker main goes on drawing, and the frames it draws prove it.
 */
@Injectable({ providedIn: 'root' })
export class ComputeDemoService {
  /** Injectable, so the tests do not wait nor compute for real. */
  clock: () => number = () => performance.now();
  defer: (run: () => void) => void = afterNextPaint;
  everyFrame: (run: () => void) => () => void = everyFrame;

  private readonly host = new WorkerHost();
  private answered?: (count: number | null) => void;

  readonly phase = signal<'idle' | 'main' | 'worker'>('idle');
  readonly main = signal<Run | null>(null);
  readonly worker = signal<Run | null>(null);
  /** What the worker took to be born and answer something trivial. It is paid only once. */
  readonly birthMs = signal<number | null>(null);
  readonly error = signal<string | null>(null);

  /** Main does it. It starts on the next paint: what says "busy" has to be on screen by then. */
  runMain(limit: number): Promise<void> {
    if (this.phase() !== 'idle') return Promise.resolve();
    this.phase.set('main');
    this.main.set(null);
    return new Promise((finished) =>
      this.defer(() => {
        const start = this.clock();
        const count = countPrimesUpTo(limit); // <- here the whole page stops
        this.main.set({ ms: this.clock() - start, frames: [], count });
        this.phase.set('idle');
        finished();
      }),
    );
  }

  /** A worker does it. The one of the first time stays, waiting for more. */
  async runWorker(example: WorkerExample, limit: number): Promise<void> {
    if (this.phase() !== 'idle') return;
    this.phase.set('worker');
    this.worker.set(null);
    this.error.set(null);
    if (await this.isBorn(example)) {
      const start = this.clock();
      const frames: number[] = [];
      const stop = this.everyFrame(() => {
        frames.push(this.clock() - start);
        this.worker.set({ ms: frames.at(-1)!, frames: [...frames] });
      });
      const count = await this.ask(limit);
      stop();
      this.worker.set(count === null ? null : { ms: this.clock() - start, frames, count });
    }
    this.phase.set('idle');
  }

  /** Another job: what was measured is not of this one. */
  clear(): void {
    this.main.set(null);
    this.worker.set(null);
  }

  reset(): void {
    this.host.close();
    this.answered?.(null);
    this.clear();
    this.birthMs.set(null);
    this.error.set(null);
    this.phase.set('idle');
  }

  private async isBorn(example: WorkerExample): Promise<boolean> {
    if (this.host.isOpen) return true;
    const start = this.clock();
    this.host.open(example, {
      onMessage: (data) => this.answered?.((data as { count: number }).count),
      onError: (message) => {
        this.error.set(message);
        this.host.close();
        this.answered?.(null);
      },
    });
    const born = (await this.ask(1)) !== null;
    if (born) this.birthMs.set(this.clock() - start);
    return born;
  }

  /** What the worker answers, or `null` if it is not going to. */
  private ask(limit: number): Promise<number | null> {
    return new Promise((answered) => {
      this.answered = answered;
      this.host.post({ command: 'compute', limit });
    });
  }
}
