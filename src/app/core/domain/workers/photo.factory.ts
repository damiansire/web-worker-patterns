import { WorkerLike } from './worker-like';

/** A worker that fixes a photo (`photo.worker.ts`). */
export const createPhotoWorker = (): WorkerLike =>
  new Worker(new URL('./photo.worker', import.meta.url), { type: 'module' });
