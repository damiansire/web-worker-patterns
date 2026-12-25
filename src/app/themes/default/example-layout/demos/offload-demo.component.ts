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
import { JobSize } from '../../../../core/services/job-size.service';
import { PhotoDemoService } from '../../../../core/services/photo-demo.service';
import { formatTime } from '../../../../core/utils/format-time';
import { DefaultButton } from '../../primitives/default-button.component';
import { offloadLine } from '../lesson-lines';
import { LessonPhoto } from '../lesson-photo.component';
import { LessonStage } from '../lesson-stage.service';

/**
 * From a photo that nobody notices to one that everybody does: about how long it takes, in ms, one
 * point worked out of how many, and how much of its frame it fills.
 */
const SIZES = [
  { name: 'chiquita', ms: 1, step: 10, shown: 22 },
  { name: 'chica', ms: 60, step: 5, shown: 36 },
  { name: 'mediana', ms: 200, step: 3, shown: 52 },
  { name: 'grande', ms: 600, step: 2, shown: 74 },
  { name: 'enorme', ms: 1700, step: 1, shown: 100 },
];
/** Shorter than this, the page stops and nobody notices: no ice, and no mission either. */
const FELT_MS = 100;

/** Lesson 04: the same photo fixed by main and by a worker, and what the page did meanwhile. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-offload-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton, LessonPhoto],
  template: `
    <div class="e-photos">
      <default-lesson-photo #main picture="beach" [size]="size().shown" [run]="job.main()">
        <default-button variant="main" [disabled]="busy()" (pressed)="fix('main')">
          Que la arregle main
        </default-button>
      </default-lesson-photo>
      <default-lesson-photo #worker picture="beach" [size]="size().shown" [run]="job.worker()">
        <default-button variant="worker" [disabled]="busy()" (pressed)="fix('worker')">
          Que la arregle el worker
        </default-button>
      </default-lesson-photo>
    </div>
    @if (job.error(); as error) {
      <p class="pp-callout e-foot e-danger" role="alert">El worker falló: {{ error }}</p>
    } @else {
      <p class="e-sub o-note">
        Cada rayita, un cuadro de tu página.
        @if (birth(); as time) {
          El worker nació en {{ time }}, una sola vez.
        }
      </p>
    }
    <div class="o-size">
      @if (resized()) {
        <label for="o-size">La foto es</label>
        <input
          #range
          id="o-size"
          type="range"
          min="0"
          step="1"
          [max]="sizes.length - 1"
          [value]="at()"
          [disabled]="busy()"
          [attr.aria-valuetext]="size().name"
          (input)="resize(range.valueAsNumber)"
        />
        <b>{{ size().name }}</b>
      } @else if (job.main() && job.worker() && !busy()) {
        <button type="button" class="pp-btn" (click)="tryLittle()">¿Y si es chiquita?</button>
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
        min-height: 2.8em;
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
    default-button {
      text-wrap: balance;
    }
  `,
})
export class OffloadDemo {
  protected readonly job = inject(PhotoDemoService);
  private readonly jobSize = inject(JobSize);
  private readonly injector = inject(Injector);
  private readonly main = viewChild.required<LessonPhoto>('main');
  private readonly worker = viewChild.required<LessonPhoto>('worker');
  private readonly range = viewChild<ElementRef<HTMLInputElement>>('range');

  protected readonly sizes = SIZES;
  protected readonly at = signal(SIZES.length - 1);
  protected readonly size = computed(() => SIZES[this.at()]);
  protected readonly resized = signal(false);
  protected readonly busy = computed(() => this.job.phase() !== 'idle');
  protected readonly birth = computed(() => {
    const ms = this.job.birthMs();
    return ms === null ? null : formatTime(ms);
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.job.reset());
    inject(LessonStage).play({
      photo: 'beach',
      line: () =>
        offloadLine({
          phase: this.job.phase(),
          main: this.job.main()?.ms ?? null,
          worker: this.job.worker()?.ms ?? null,
          failed: this.job.error() !== null,
          size: this.resized() ? this.size().name : null,
        }),
      done: () => !this.busy() && !!this.job.worker() && this.size().ms >= FELT_MS,
      stuck: () => this.job.phase() === 'main' && this.size().ms >= FELT_MS,
      workers: () => [{ mood: this.job.phase() === 'worker' ? 'busy' : 'idle' }],
    });
  }

  protected fix(who: 'main' | 'worker'): Promise<void> {
    const { ms, step } = this.size();
    const job = this.jobSize.photoFor(ms, 'beach', step);
    return who === 'main'
      ? this.job.runMain(job, this.main().anew)
      : this.job.runWorker(job, this.worker().anew);
  }

  protected resize(at: number): void {
    this.at.set(at);
    this.job.clear();
    void this.main().anew();
    void this.worker().anew();
  }

  /** So little that both answer at once: they do it without being asked. */
  protected async tryLittle(): Promise<void> {
    this.resized.set(true);
    this.resize(0);
    await this.fix('main');
    await this.fix('worker');
    // The button that was here is gone: the focus goes to what replaced it.
    afterNextRender(() => this.range()?.nativeElement.focus(), { injector: this.injector });
  }
}
