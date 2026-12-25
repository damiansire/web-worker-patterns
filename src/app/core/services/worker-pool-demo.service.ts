import { inject, Injectable, signal } from '@angular/core';
import { WorkerPool } from '@worker-patterns/core';
import { WorkerExample } from '../domain/examples/example.model';
import { readFailure } from '../domain/workers/worker-host';
import { JobSize } from './job-size.service';

/** A box of the pile: a job, and which worker took it. */
export interface PileBox {
  id: number;
  /** How much work it is: 1, 2 or 3. */
  weight: number;
  /** 1..N, or null while it waits. */
  worker: number | null;
  done: boolean;
}

/**
 * One pile of boxes, for one worker or for many (examples 09 and 10). The pile is always the
 * same, so the times can be compared, and the work is real: nothing waits on purpose. Who gets
 * what is decided by `WorkerPool` (`@worker-patterns/core`): whoever ends takes the next one.
 */
@Injectable({ providedIn: 'root' })
export class WorkerPoolDemoService {
  /** Injectable, so the tests do not depend on the machine. */
  clock: () => number = () => performance.now();
  private readonly jobs = inject(JobSize);
  private pool?: WorkerPool<number>;

  readonly boxes = signal<readonly PileBox[]>([]);
  /** How many workers are at it; 0 if nobody is. */
  readonly team = signal(0);
  /** What the whole pile took, in ms, by how many workers there were. The last one goes last. */
  readonly times = signal<ReadonlyMap<number, number>>(new Map());
  readonly error = signal<string | null>(null);

  /** Another pile: what the previous one took does not count. */
  pile(weights: readonly number[]): void {
    this.reset();
    this.boxes.set(weights.map((weight, i) => ({ id: i + 1, weight, worker: null, done: false })));
  }

  /** `unitMs`: about how long a box of weight 1 takes on this device. */
  run(example: WorkerExample, workers: number, unitMs: number): void {
    const { workerFactory } = example;
    if (this.team() || !workerFactory) return;
    this.error.set(null);
    this.putBack();
    // Before looking at the clock: the first time, the size is found out by trying.
    const tasks = this.boxes().map(({ id, weight }) => ({
      id,
      payload: this.jobs.limitFor(unitMs * weight),
    }));
    this.team.set(workers);
    const start = this.clock();
    this.pool = new WorkerPool<number>(
      {
        poolSize: workers,
        tasks,
        workerFactory: () => workerFactory(),
        buildMessage: ({ payload }) => ({ command: 'compute', limit: payload }),
      },
      {
        onDispatch: (slot, id) => this.change(id, { worker: slot + 1 }),
        onTaskSettled: (_, id, outcome, data) =>
          outcome === 'done' ? this.change(id, { done: true }) : this.fail(data),
        onFinish: () => {
          const ms = this.clock() - start;
          this.times.update((all) => {
            const times = new Map(all);
            times.delete(workers);
            return times.set(workers, ms);
          });
          this.team.set(0);
        },
      },
    );
    this.pool.start();
  }

  reset(): void {
    this.stop();
    this.boxes.set([]);
    this.times.set(new Map());
    this.error.set(null);
  }

  private change(id: number, change: Partial<PileBox>): void {
    this.boxes.update((boxes) => boxes.map((box) => (box.id === id ? { ...box, ...change } : box)));
  }

  private putBack(): void {
    this.boxes.update((boxes) => boxes.map((box) => ({ ...box, worker: null, done: false })));
  }

  /** One that fails ends the round: a time with boxes left out would be a lie. */
  private fail(reason: unknown): void {
    this.stop();
    this.putBack();
    this.error.set(readFailure(reason).message);
  }

  private stop(): void {
    this.pool?.reset();
    this.pool = undefined;
    this.team.set(0);
  }
}
