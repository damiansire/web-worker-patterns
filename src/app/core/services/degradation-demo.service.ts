import { inject, Injectable, signal } from '@angular/core';
import { PhotoJob } from '../domain/workers/photo.worker.logic';
import { NewSheet, PhotoDemoService } from './photo-demo.service';

/**
 * Lesson 13, plan B: a worker fixes the photo and, if it cannot, main fixes the same one. Whoever
 * asks for it does not need to know which of the two it was.
 */
@Injectable({ providedIn: 'root' })
export class DegradationDemoService {
  private readonly photo = inject(PhotoDemoService);

  readonly supported = signal(typeof Worker !== 'undefined');
  /** To see plan B without breaking anything: as if the worker did not start. */
  readonly off = signal(false);

  /** `sheets`: where each one leaves it, if it is the one that does it. */
  async fix(job: PhotoJob, sheets: Record<'main' | 'worker', NewSheet>): Promise<void> {
    if (this.supported() && !this.off()) {
      await this.photo.runWorker(job, sheets.worker);
      // That there are workers does not mean that this one works: its file may not load.
      if (!this.photo.error()) return;
    }
    await this.photo.runMain(job, sheets.main);
  }

  reset(): void {
    this.photo.reset();
    this.off.set(false);
  }
}
