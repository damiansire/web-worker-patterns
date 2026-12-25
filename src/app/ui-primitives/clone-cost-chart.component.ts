import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CopyCurve } from '../core/domain/clone-cost';
import { formatNumber } from '../core/utils/format-number';
import { formatTime } from '../core/utils/format-time';

/**
 * How long main was busy copying each box, by its weight (example 15). The two rulers do not
 * move: the last curve is in color and the previous ones stay in gray, to be compared. The
 * drawing stretches to its box and the texts are HTML, so they keep the size of the page.
 */
@Component({
  selector: 'wwp-clone-cost-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="cc-y"
      ><span>{{ ruler() }} ms</span><span>↑ main más ocupado</span></span
    >
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" [attr.aria-label]="summary()">
      @for (curve of drawn(); track curve.pieces) {
        <g [class.is-last]="$last">
          <path class="cc-line" [attr.d]="curve.line" />
          <path class="cc-rim" [attr.d]="curve.dots" />
          <path class="cc-dot" [attr.d]="curve.dots" />
        </g>
      }
    </svg>
    <span class="cc-x">
      <span>0</span><span>pesa más →</span><span>{{ heaviest() }} MB</span>
    </span>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 0.3em;
      min-width: 0;
      color: var(--ink-muted);
      font-size: var(--fs-label);
      line-height: 1.3;
    }
    svg {
      width: 100%;
      height: var(--cc-tall, 12em);
      overflow: visible;
      border-bottom: 1.5px solid var(--ink);
      border-left: 1.5px solid var(--ink);
    }
    path {
      fill: none;
      stroke-linecap: round;
      stroke-linejoin: round;
      vector-effect: non-scaling-stroke;
    }
    .cc-line {
      stroke: var(--pp-line-strong);
      stroke-width: 2;
    }
    .cc-rim {
      stroke: var(--pp-line-strong);
      stroke-width: 9;
    }
    .cc-dot {
      stroke: var(--pp-well);
      stroke-width: 6;
    }
    .is-last {
      .cc-line {
        stroke: var(--pp-peach-2);
        stroke-width: 3;
      }
      .cc-rim {
        stroke: var(--ink);
        stroke-width: 12;
      }
      .cc-dot {
        stroke: var(--pp-peach-2);
        stroke-width: 9;
      }
    }
    .cc-x,
    .cc-y {
      display: flex;
      justify-content: space-between;
      gap: 0.8em;
    }
    .cc-y {
      justify-content: start;
    }
  `,
})
export class CloneCostChartComponent {
  readonly curves = input.required<readonly CopyCurve[]>();
  /** The top of the chart, in ms. */
  readonly ruler = input.required<number>();
  /** The right end, in megas. */
  readonly heaviest = input.required<number>();

  protected readonly drawn = computed(() =>
    this.curves().map(({ pieces, points }) => {
      const at = points.map(
        ({ mb, ms }) => `${(mb / this.heaviest()) * 100} ${100 - (ms / this.ruler()) * 100}`,
      );
      return { pieces, line: 'M' + at.join('L'), dots: at.map((p) => `M${p}h0`).join('') };
    }),
  );

  protected readonly summary = computed(
    () =>
      this.curves()
        .map(({ pieces, points }) => {
          const last = points[points.length - 1];
          const way = pieces === 1 ? 'Entera' : `En ${formatNumber(pieces)} pedazos`;
          return `${way}, la caja de ${last.mb} MB ocupó a main ${formatTime(last.ms)}.`;
        })
        .join(' ') || 'Todavía no hay nada medido.',
  );
}
