import { inject, Injectable, signal } from '@angular/core';
import { WorkerPool } from '@worker-patterns/core';
import { finish, give, open, Pile, pileOf, tookOf } from '../domain/box-round';
import { WorkerExample } from '../domain/examples/example.model';
import { readFailure, WorkerHost } from '../domain/workers/worker-host';
import { JobSize } from './job-size.service';

/** Each way of doing the pile: with one worker or with many (09), by hand or from the line (10). */
export type RoundKey = string | number;

/**
 * One pile of boxes and several ways of doing it (examples 09 and 10). Each round has its own
 * copy of the pile, so they stay side by side, and the work is real: nothing waits on purpose.
 * Who does what is decided by `WorkerPool` (`@worker-patterns/core`), where whoever ends takes
 * the next one, or it was decided beforehand, by hand.
 */
@Injectable({ providedIn: 'root' })
export class WorkerPoolDemoService {
  /** Injectable, so the tests do not depend on the machine. */
  clock: () => number = () => performance.now();
  private readonly jobs = inject(JobSize);
  private pool?: WorkerPool<number>;
  private hosts: WorkerHost[] = [];
  private start = 0;

  readonly rounds = signal<ReadonlyMap<RoundKey, Pile>>(new Map());
  /** The round that is going on. */
  readonly running = signal<RoundKey | null>(null);
  readonly error = signal<string | null>(null);

  /** Now, in ms from the start of the round. */
  time(): number {
    return this.clock() - this.start;
  }

  /** The boxes of a round, all in the line: what they took before does not count any more. */
  lay(round: RoundKey, weights: readonly number[]): void {
    if (this.running() !== round) this.change(round, () => pileOf(weights));
  }

  /** The next in the line goes to that worker, which does not start yet. */
  give(round: RoundKey, worker: number): void {
    if (this.running() !== round) this.change(round, (pile) => give(pile, worker));
  }

  /**
   * Whoever ends takes the next one from the line. `unitMs`: about how long a box of weight 1
   * takes on this device.
   */
  workFromLine(example: WorkerExample, round: RoundKey, team: number, unitMs: number): void {
    const { workerFactory } = example;
    if (this.running() !== null || !workerFactory) return;
    const tasks = this.sizes(round, unitMs).map(({ id, limit }) => ({ id, payload: limit }));
    this.begin(round);
    this.pool = new WorkerPool<number>(
      {
        poolSize: team,
        tasks,
        workerFactory: () => workerFactory(),
        buildMessage: ({ payload }) => ({ command: 'compute', limit: payload }),
      },
      {
        onDispatch: (slot) => {
          const worker = slot + 1;
          this.change(round, (pile) => open(give(pile, worker), worker, this.time()));
        },
        onTaskSettled: (slot, _, outcome, data) =>
          outcome === 'done'
            ? this.change(round, (pile) => finish(pile, slot + 1, this.time()))
            : this.fail(round, readFailure(data).message),
        onFinish: () => this.running.set(null),
      },
    );
    this.pool.start();
  }

  /** Each worker with its own from the start: nobody can take the box of another. */
  workByHand(example: WorkerExample, round: RoundKey, unitMs: number): void {
    if (this.running() !== null || !example.workerFactory) return;
    const sizes = this.sizes(round, unitMs);
    this.begin(round);
    for (const worker of new Set(sizes.map((box) => box.worker!))) {
      const host = new WorkerHost();
      this.hosts.push(host);
      host.open(example, {
        onMessage: () => this.next(round, worker),
        onError: (message) => this.fail(round, message),
      });
      this.change(round, (pile) => open(pile, worker, this.time()));
      for (const { limit } of sizes.filter((box) => box.worker === worker)) {
        host.post({ command: 'compute', limit });
      }
    }
  }

  reset(): void {
    this.stop();
    this.rounds.set(new Map());
    this.error.set(null);
  }

  private next(round: RoundKey, worker: number): void {
    const at = this.time();
    this.change(round, (pile) => open(finish(pile, worker, at), worker, at));
    if (tookOf(this.rounds().get(round)!) !== null) this.stop();
  }

  /** Before looking at the clock: the first time, the size of a job is found out by trying. */
  private sizes(round: RoundKey, unitMs: number) {
    return (this.rounds().get(round) ?? []).map(({ id, worker, weight }) => ({
      id,
      worker,
      limit: this.jobs.limitFor(unitMs * weight),
    }));
  }

  private begin(round: RoundKey): void {
    this.error.set(null);
    this.running.set(round);
    this.start = this.clock();
  }

  private change(round: RoundKey, what: (pile: Pile) => Pile): void {
    this.rounds.update((rounds) => new Map(rounds).set(round, what(rounds.get(round) ?? [])));
  }

  /** One that fails ends the round: a time with boxes left out would be a lie. */
  private fail(round: RoundKey, message: string): void {
    this.stop();
    this.change(round, (pile) => pileOf(pile.map(({ weight }) => weight)));
    this.error.set(message);
  }

  private stop(): void {
    this.pool?.reset();
    this.pool = undefined;
    this.hosts.forEach((host) => host.close());
    this.hosts = [];
    this.running.set(null);
  }
}
