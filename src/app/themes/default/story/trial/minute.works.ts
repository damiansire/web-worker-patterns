import { createPhotoWorker } from '../../../../core/domain/workers/photo.factory';
import type { Picture } from '../../../../core/domain/workers/photo.pictures';
import {
  fixPhoto,
  PhotoJob,
  PhotoOrder,
  PhotoReport,
  STRIPS,
} from '../../../../core/domain/workers/photo.worker.logic';
import { WorkerLike } from '../../../../core/domain/workers/worker-like';
import { Blocked, Blocker } from './blocker';

/** How long the violet hand takes: time for the player to do a few cards of their own. */
const HELP_MS = 3800;
/** How long main takes at the end, with the page really stuck. */
const BLOCK_MS = 2000;

const jobOf = (picture: Picture, ms: number): PhotoJob => ({ picture, strips: STRIPS, ms });

/** Who really fixes the photos of "Un minuto" that the player doesn't: a worker, and then main. */
export class MinuteWorks {
  private readonly blocker = new Blocker();
  private worker: WorkerLike | null = null;

  constructor(private readonly createWorker: () => WorkerLike = createPhotoWorker) {}

  /** In a thread of its own. Resolves when it is back. */
  fix(picture: Picture): Promise<void> {
    this.destroy();
    return new Promise((done, failed) => {
      const worker = this.createWorker();
      this.worker = worker;
      worker.onmessage = ({ data }: MessageEvent<PhotoReport>) => {
        if (data.type !== 'done') return; // one more strip
        this.destroy();
        done();
      };
      worker.onerror = () => {
        this.destroy();
        failed(new Error('worker'));
      };
      const order: PhotoOrder = { job: jobOf(picture, HELP_MS), canvas: null };
      worker.postMessage(order);
    });
  }

  /** Right here, in one go: nothing on the page answers until it is over. */
  block(picture: Picture): Promise<Blocked> {
    return this.blocker.run(() => [...fixPhoto(jobOf(picture, BLOCK_MS))]);
  }

  noteTouch(event: Event): void {
    this.blocker.note(event);
  }

  destroy(): void {
    this.worker?.terminate();
    this.worker = null;
  }
}
