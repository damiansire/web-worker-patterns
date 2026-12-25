import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Run } from '../../../core/services/photo-demo.service';
import { formatTime } from '../../../core/utils/format-time';
import { STRIP_MS, stripPaths } from './lesson-strip.logic';

/**
 * What the page did while somebody worked: marks for the frames it got to draw, a red block where
 * it drew none. It is measured, not drawn by decree, and it stays there to be compared.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-lesson-strip',
  template: `
    <svg viewBox="0 0 ${STRIP_MS} 100" preserveAspectRatio="none" aria-hidden="true">
      <path class="t-job" [attr.d]="paths()?.job" />
      <path class="t-stuck" [attr.d]="paths()?.stuck" />
      <path class="t-frames" [attr.d]="paths()?.frames" />
    </svg>
    <span class="t-ms">{{ time() }}</span>
  `,
  styles: `
    @use './small' as *;

    :host {
      display: flex;
      align-items: center;
      gap: 0.8em;
      min-width: 0;
    }
    svg {
      flex: 1;
      min-width: 0;
      height: 2.2em;
      border: 1.5px solid var(--pp-ink-2);
      border-radius: 0.4em;
      background: #fffdf9;
    }
    .t-job {
      fill: var(--pp-line-strong);
    }
    .t-stuck {
      fill: var(--thread-blocked);
    }
    .t-frames {
      stroke: var(--pp-ink-2);
      stroke-width: 1.5;
      vector-effect: non-scaling-stroke;
    }
    .t-ms {
      min-width: 3.6em;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }
    @include small {
      .t-frames {
        stroke-width: 1;
      }
    }
    @include photos-low {
      :host {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 2px;
        align-content: center;
        font-size: var(--fs-label);
      }
      svg {
        width: 100%;
      }
      .t-ms {
        min-height: 1.4em;
        line-height: 1.4;
      }
    }
  `,
})
export class LessonStrip {
  readonly run = input.required<Run | null>();
  protected readonly paths = computed(() => {
    const run = this.run();
    return run && stripPaths(run);
  });
  protected readonly time = computed(() => {
    const run = this.run();
    return run ? formatTime(run.ms) : '';
  });
}
