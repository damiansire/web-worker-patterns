import { Injectable, signal } from '@angular/core';
import { WorkerExample } from '../domain/examples/example.model';
import { readFailure } from '../domain/workers/worker-host';
import { WorkerLike } from '../domain/workers/worker-like';

export type LifecycleStatus = 'idle' | 'running' | 'terminated' | 'done';

/**
 * The life of a worker (example 06): it is born with each task, and it ends because main cuts it
 * (`terminate()`: at once, and what it was doing is lost) or because it got to the end and closed
 * itself. Either way it is not used again: the next task needs another one.
 */
@Injectable({ providedIn: 'root' })
export class LifecycleDemoService {
  private worker?: WorkerLike;

  readonly status = signal<LifecycleStatus>('idle');
  /** Steps done by the worker that is there now, or by the last one there was. */
  readonly step = signal(0);
  /** How many workers were born so far. */
  readonly births = signal(0);
  readonly error = signal<string | null>(null);

  start(example: WorkerExample, steps: number): void {
    if (this.status() === 'running' || !example.workerFactory) return;
    let worker: WorkerLike;
    try {
      worker = example.workerFactory();
    } catch (error) {
      this.error.set(readFailure(error).message);
      return;
    }
    this.worker = worker;
    this.births.update((births) => births + 1);
    this.step.set(0);
    this.error.set(null);
    this.status.set('running');

    worker.onmessage = ({ data }: MessageEvent<{ type: string; step: number }>) => {
      if (data.type === 'step') {
        this.step.set(data.step);
      } else {
        this.status.set('done');
        this.worker = undefined; // it closed itself
      }
    };
    // Its file did not load: that one was not born, and nobody cut it.
    worker.onerror = (event) => {
      (event as { preventDefault?: () => void })?.preventDefault?.();
      this.end();
      this.births.update((births) => births - 1);
      this.error.set(readFailure(event).message);
      this.status.set('idle');
    };
    worker.postMessage({ steps });
  }

  terminate(): void {
    if (this.status() !== 'running') return;
    this.end();
    this.status.set('terminated');
  }

  reset(): void {
    this.end();
    this.step.set(0);
    this.births.set(0);
    this.error.set(null);
    this.status.set('idle');
  }

  private end(): void {
    this.worker?.terminate();
    this.worker = undefined;
  }
}
