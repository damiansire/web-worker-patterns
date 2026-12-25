import { inject, Injectable, signal } from '@angular/core';
import { WorkerExample } from '../domain/examples/example.model';
import { ComputeDemoService } from './compute-demo.service';

/**
 * Lesson 13, plan B: a worker does the count and, if it cannot, main does the same one. Whoever
 * asks for it does not need to know which of the two it was.
 */
@Injectable({ providedIn: 'root' })
export class DegradationDemoService {
  private readonly job = inject(ComputeDemoService);

  readonly supported = signal(typeof Worker !== 'undefined');
  /** To see plan B without breaking anything: as if the worker did not start. */
  readonly off = signal(false);

  async count(example: WorkerExample, limit: number): Promise<void> {
    if (this.supported() && !this.off()) {
      await this.job.runWorker(example, limit);
      // That there are workers does not mean that this one works: its file may not load.
      if (!this.job.error()) return;
    }
    await this.job.runMain(limit);
  }

  reset(): void {
    this.job.reset();
    this.off.set(false);
  }
}
