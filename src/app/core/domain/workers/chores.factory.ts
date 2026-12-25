import { WorkerLike } from './worker-like';

/** The worker of "Seis cajas" and "Un minuto" (`chores.worker.ts`). */
export const createChoresWorker = (): WorkerLike =>
  new Worker(new URL('./chores.worker', import.meta.url), { type: 'module' });
