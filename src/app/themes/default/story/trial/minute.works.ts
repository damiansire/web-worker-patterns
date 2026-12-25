import { createChoresWorker } from '../../../../core/domain/workers/chores.factory';
import { ChoreOrder, ChoreReport } from '../../../../core/domain/workers/chores.worker.logic';
import { countPrimesFor } from '../../../../core/domain/workers/primes.worker.logic';
import { WorkerLike } from '../../../../core/domain/workers/worker-like';
import { Blocked, Blocker } from './blocker';

/** How long the violet hand counts: time for the player to do a few cards of their own. */
const COUNT_MS = 3800;
/** How long main counts at the end, with the page really stuck. */
const BLOCK_MS = 2000;

/** Who really counts in "Un minuto": a worker first, and main at the end. */
export class MinuteWorks {
  private readonly blocker = new Blocker();
  private worker: WorkerLike | null = null;

  constructor(private readonly createWorker: () => WorkerLike = createChoresWorker) {}

  /** In a thread of its own. How many primes it found. */
  count(): Promise<number> {
    this.destroy();
    return new Promise((done, failed) => {
      const worker = this.createWorker();
      this.worker = worker;
      worker.onmessage = ({ data }: MessageEvent<ChoreReport>) => {
        this.destroy();
        if (data.type === 'done' && data.total) done(data.total);
        else failed(new Error('worker'));
      };
      worker.onerror = () => {
        this.destroy();
        failed(new Error('worker'));
      };
      const order: ChoreOrder = { id: 1, type: 'primes', ms: COUNT_MS };
      worker.postMessage(order);
    });
  }

  /** Right here, in one go: nothing on the page answers until it is over. */
  block(): Promise<Blocked> {
    return this.blocker.run(() => countPrimesFor(BLOCK_MS));
  }

  noteTouch(event: Event): void {
    this.blocker.note(event);
  }

  destroy(): void {
    this.worker?.terminate();
    this.worker = null;
  }
}
