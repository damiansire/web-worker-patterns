import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { ComputeDemoService } from '../../../../core/services/compute-demo.service';
import { JobSize } from '../../../../core/services/job-size.service';
import { formatTime } from '../../../../core/utils/format-time';
import { DefaultButton } from '../../primitives/default-button.component';
import { offloadLine } from '../lesson-lines';
import { LessonStage } from '../lesson-stage.service';
import { LessonStrip } from '../lesson-strip.component';

/** From something nobody notices to something everybody does: about how long it takes, in ms. */
const SIZES = [
  { name: 'poquito', ms: 0.2 },
  { name: 'poco', ms: 60 },
  { name: 'bastante', ms: 300 },
  { name: 'mucho', ms: 900 },
  { name: 'muchísimo', ms: 1700 },
];
/** Shorter than this, the page stops and nobody notices: no ice, and no mission either. */
const FELT_MS = 100;

/** Lesson 04: the same count done by main and by a worker, and what the page did meanwhile. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-offload-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton, LessonStrip],
  template: `
    @if (job.error(); as error) {
      <p class="pp-callout e-foot e-danger" role="alert">El worker falló: {{ error }}</p>
    }
    <div class="e-runs">
      <default-button variant="main" [disabled]="busy()" (pressed)="run('main')">
        Que la haga main
      </default-button>
      <default-lesson-strip [run]="job.main()" />
      <default-button variant="worker" [disabled]="busy()" (pressed)="run('worker')">
        Que la haga el worker
      </default-button>
      <default-lesson-strip [run]="job.worker()" />
    </div>
    <p class="e-sub o-note">
      Cada rayita es un cuadro que la página alcanzó a dibujar.
      @if (birth(); as time) {
        El worker tardó {{ time }} en nacer, una sola vez.
      }
    </p>
    <div class="o-size">
      @if (resized()) {
        <label for="o-size">La cuenta es</label>
        <input
          #range
          id="o-size"
          type="range"
          min="0"
          step="1"
          [max]="sizes.length - 1"
          [value]="step()"
          [disabled]="busy()"
          [attr.aria-valuetext]="size().name"
          (input)="resize(range.valueAsNumber)"
        />
        <b>{{ size().name }}</b>
      } @else if (job.main() && job.worker() && !busy()) {
        <button type="button" class="pp-btn" (click)="tryLittle()">¿Y si es poquito?</button>
      }
    </div>
  `,
  styles: `
    @use '../small' as *;

    /* Room for the longest version: when the worker is born, nothing moves. */
    .o-note {
      min-height: 1.4em;
    }
    .o-size {
      display: flex;
      align-items: center;
      gap: 0.8em;
      min-height: 2.9em;
    }
    label,
    b {
      flex: none;
    }
    input {
      flex: 0 1 18em;
      min-width: 0;
      height: 44px;
      accent-color: var(--ink);
      cursor: pointer;
    }
    @container e-demo (max-width: 560px) {
      .o-note {
        min-height: 4.2em;
      }
      .o-size {
        flex-wrap: wrap;
        gap: 0 0.5em;
        min-height: calc(1.5em + 44px);
      }
      input {
        order: 1;
        flex: 1 0 100%;
      }
    }
    @include small {
      .o-size {
        flex-wrap: nowrap;
        min-height: 44px;
        font-size: var(--fs-label);
      }
      input {
        order: 0;
        flex: 1;
      }
    }
    /* Each one with its strip under it, and the two side by side. */
    @include lying {
      .e-runs:not(.e-runs--short) {
        grid-template: auto auto / repeat(2, minmax(0, 1fr));
        grid-auto-flow: column;
        gap: 6px 12px;

        > * {
          margin: 0;
        }
      }
      default-button {
        --e-pad: 0.3em;
        display: grid;
        line-height: 1.15;
      }
      .o-note {
        min-height: 2.8em;
      }
    }
  `,
})
export class OffloadDemo {
  protected readonly job = inject(ComputeDemoService);
  private readonly jobSize = inject(JobSize);
  private readonly example = inject(ExampleLayoutController).example;
  private readonly injector = inject(Injector);
  private readonly range = viewChild<ElementRef<HTMLInputElement>>('range');

  protected readonly sizes = SIZES;
  protected readonly step = signal(SIZES.length - 1);
  protected readonly size = computed(() => SIZES[this.step()]);
  protected readonly resized = signal(false);
  protected readonly busy = computed(() => this.job.phase() !== 'idle');
  protected readonly birth = computed(() => {
    const ms = this.job.birthMs();
    return ms === null ? null : formatTime(ms);
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.job.reset());
    inject(LessonStage).play({
      line: () =>
        offloadLine({
          phase: this.job.phase(),
          main: this.job.main()?.ms ?? null,
          worker: this.job.worker()?.ms ?? null,
          size: this.resized() ? this.size().name : null,
        }),
      done: () => !this.busy() && !!this.job.worker() && this.size().ms >= FELT_MS,
      stuck: () => this.job.phase() === 'main' && this.size().ms >= FELT_MS,
      workers: () => [{ mood: this.job.phase() === 'worker' ? 'busy' : 'idle' }],
    });
  }

  protected async run(who: 'main' | 'worker'): Promise<void> {
    const example = this.example();
    const limit = this.jobSize.limitFor(this.size().ms);
    if (who === 'main') await this.job.runMain(limit);
    else if (example) await this.job.runWorker(example, limit);
  }

  protected resize(step: number): void {
    this.step.set(step);
    this.job.clear();
  }

  /** So little that both answer at once: they do it without being asked. */
  protected async tryLittle(): Promise<void> {
    this.resized.set(true);
    this.resize(0);
    await this.run('main');
    await this.run('worker');
    // The button that was here is gone: the focus goes to what replaced it.
    afterNextRender(() => this.range()?.nativeElement.focus(), { injector: this.injector });
  }
}
