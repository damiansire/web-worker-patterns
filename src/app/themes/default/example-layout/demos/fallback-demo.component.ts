import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  viewChild,
} from '@angular/core';
import { DegradationDemoService } from '../../../../core/services/degradation-demo.service';
import { JobSize } from '../../../../core/services/job-size.service';
import { PhotoDemoService } from '../../../../core/services/photo-demo.service';
import { DefaultButton } from '../../primitives/default-button.component';
import { fallbackLine } from '../lesson-lines';
import { LessonPhoto } from '../lesson-photo.component';
import { LessonStage } from '../lesson-stage.service';

/** About how long the photo takes: when main fixes it, that the page stops has to be seen. */
const JOB_MS = 1700;

/** Lesson 13: a worker fixes the photo and, if it does not start, main fixes the same one. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-fallback-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton, LessonPhoto],
  template: `
    <div class="f-ask">
      <default-button
        [variant]="hasWorker() ? 'worker' : 'main'"
        [disabled]="busy()"
        (pressed)="fix()"
      >
        Arreglar la foto
      </default-button>
      <label>
        <input
          type="checkbox"
          [checked]="!hasWorker()"
          [disabled]="busy() || !plan.supported()"
          (change)="plan.off.set(!plan.off())"
        />
        Hacé de cuenta que el worker no arranca
      </label>
    </div>
    <div class="e-photos" [class.is-same]="same()">
      <default-lesson-photo #worker picture="camp" [run]="job.worker()">
        <b>Con worker</b>
      </default-lesson-photo>
      <default-lesson-photo #main picture="camp" [run]="job.main()">
        <b>Sin worker</b>
      </default-lesson-photo>
    </div>
    <p class="e-sub">Cada rayita, un cuadro de tu página.</p>
  `,
  styles: `
    @use '../small' as *;

    .f-ask {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 1.6em;
    }
    label {
      display: flex;
      align-items: center;
      gap: 0.6em;
      min-height: 44px;
      line-height: 1.3;
      cursor: pointer;
    }
    input {
      flex: none;
      width: 1.4em;
      height: 1.4em;
      margin: 0;
      accent-color: var(--ink);
      cursor: pointer;
    }
    .is-same {
      --p-line: var(--pp-green-line);
    }
    @include small {
      .f-ask {
        flex-wrap: nowrap;
        gap: 14px;
        line-height: 1.2;
      }
      label {
        font-size: var(--fs-label);
      }
    }
    @include standing {
      default-button {
        flex: 0 0 7.6em;
      }
    }
    @include lying {
      default-button {
        flex: none;
      }
    }
  `,
})
export class FallbackDemo {
  protected readonly plan = inject(DegradationDemoService);
  protected readonly job = inject(PhotoDemoService);
  private readonly jobSize = inject(JobSize);
  private readonly main = viewChild.required<LessonPhoto>('main');
  private readonly worker = viewChild.required<LessonPhoto>('worker');

  protected readonly busy = computed(() => this.job.phase() !== 'idle');
  protected readonly hasWorker = computed(() => this.plan.supported() && !this.plan.off());
  /** Both did it: it was the same job, so it is the same photo. */
  protected readonly same = computed(() => !!this.job.main()?.done && !!this.job.worker()?.done);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.plan.reset());
    inject(LessonStage).play({
      photo: 'camp',
      line: () =>
        fallbackLine({
          phase: this.job.phase(),
          off: !this.hasWorker(),
          failed: !this.plan.supported() || !!this.job.error(),
          worker: !!this.job.worker(),
          main: !!this.job.main(),
        }),
      done: () => !this.busy() && !!this.job.main() && (this.same() || !this.canCompare()),
      stuck: () => this.job.phase() === 'main',
      workers: () => [{ mood: this.workerMood() }],
    });
  }

  protected fix(): void {
    const job = this.jobSize.photoFor(JOB_MS, 'camp');
    void this.plan.fix(job, { main: this.main().anew, worker: this.worker().anew });
  }

  /** Without a worker that starts there is nothing to compare plan B with. */
  private canCompare(): boolean {
    return this.plan.supported() && !this.job.error();
  }

  private workerMood() {
    if (!this.hasWorker() || this.job.error()) return 'gone';
    return this.job.phase() === 'worker' ? 'busy' : 'idle';
  }
}
