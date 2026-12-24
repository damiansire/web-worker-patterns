import { WorkerLike } from './worker-like';

/** The worker that waits for the pile, with its arms open. */
export const createPileWorker = (): WorkerLike =>
  new Worker(new URL('./pile.worker', import.meta.url), { type: 'module' });
