import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { ComputeDemoService } from '../../../../core/services/compute-demo.service';
import { DegradationDemoService } from '../../../../core/services/degradation-demo.service';
import { JobSize } from '../../../../core/services/job-size.service';
import { formatNumber } from '../../../../core/utils/format-number';
import { DefaultButton } from '../../primitives/default-button.component';
import { fallbackLine } from '../lesson-lines';
import { LessonStage } from '../lesson-stage.service';
import { LessonStrip } from '../lesson-strip.component';

/** About how long the count takes: when main does it, that the page stops has to be seen. */
const JOB_MS = 1700;

/** Lesson 13: a worker does the count and, if it does not start, main does the same one. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-fallback-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton, LessonStrip],
  template: `
    <div class="f-ask">
      <default-button
        [variant]="hasWorker() ? 'worker' : 'main'"
        [disabled]="busy()"
        (pressed)="count()"
      >
        Contar los primos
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
    <div class="f-runs">
      @for (row of rows(); track row.name) {
        <div class="f-run">
          <b>{{ row.name }}</b>
          <span [class.is-same]="same()">{{ row.found }}</span>
          <default-lesson-strip [run]="row.run" />
        </div>
      }
    </div>
    <p class="e-sub">Cada rayita es un cuadro que la página alcanzó a dibujar.</p>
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
    .f-run {
      display: grid;
      grid-template: 'name strip found' auto / auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 6px 1em;
    }
    .f-run + .f-run {
      margin-top: 12px;
    }
    /* What each one found has its place from the start: nothing moves when it comes. */
    span {
      grid-area: found;
      min-width: 16.5ch;
      min-height: 2em;
      padding: 0.2em 0.6em;
      border: 1.5px solid transparent;
      border-radius: 0.4em;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }
    .is-same {
      border-color: var(--pp-green-line);
      background: var(--pp-green-tile);
    }
    default-lesson-strip {
      grid-area: strip;
    }
    @container e-demo (max-width: 560px) {
      .f-run {
        grid-template: 'name found' auto 'strip strip' auto / 1fr auto;
      }
      span {
        text-align: right;
      }
    }
    @include standing {
      .f-run {
        row-gap: 2px;
      }
      .f-run + .f-run {
        margin-top: 6px;
      }
      span {
        min-height: 1.85em;
        padding-block: 0.1em;
      }
    }
    @include lying {
      .f-ask {
        flex-wrap: nowrap;
        gap: 14px;
        line-height: 1.2;
      }
      .f-runs {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px;
      }
      .f-run {
        grid-template: 'name' auto 'strip' auto 'found' auto / minmax(0, 1fr);
        gap: 4px;
      }
      .f-run + .f-run {
        margin: 0;
      }
      span {
        min-width: 0;
        text-align: start;
      }
    }
  `,
})
export class FallbackDemo {
  protected readonly plan = inject(DegradationDemoService);
  private readonly job = inject(ComputeDemoService);
  private readonly jobSize = inject(JobSize);
  private readonly example = inject(ExampleLayoutController).example;

  protected readonly busy = computed(() => this.job.phase() !== 'idle');
  protected readonly hasWorker = computed(() => this.plan.supported() && !this.plan.off());
  protected readonly rows = computed(() =>
    [
      { name: 'Con worker', run: this.job.worker() },
      { name: 'Sin worker', run: this.job.main() },
    ].map((row) => ({
      ...row,
      found: row.run?.count === undefined ? '' : `${formatNumber(row.run.count)} primos`,
    })),
  );
  protected readonly same = computed(
    () => !!this.job.main() && this.job.main()?.count === this.job.worker()?.count,
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.plan.reset());
    inject(LessonStage).play({
      line: () =>
        fallbackLine({
          phase: this.job.phase(),
          off: !this.hasWorker(),
          failed: !!this.job.error(),
          worker: !!this.job.worker(),
          main: !!this.job.main(),
        }),
      done: () => !this.busy() && !!this.job.main() && (this.same() || !this.canCompare()),
      stuck: () => this.job.phase() === 'main',
      workers: () => [{ mood: this.workerMood() }],
    });
  }

  protected count(): void {
    const example = this.example();
    if (example) void this.plan.count(example, this.jobSize.limitFor(JOB_MS));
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
