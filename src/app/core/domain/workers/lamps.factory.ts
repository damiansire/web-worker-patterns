import { WorkerLike } from './worker-like';

/** A new worker with its own row of lamps (`lamps.worker.ts`). */
export const createLampsWorker = (): WorkerLike =>
  new Worker(new URL('./lamps.worker', import.meta.url), { type: 'module' });
