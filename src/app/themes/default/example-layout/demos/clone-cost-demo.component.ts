import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import {
  CloneCostDemoService,
  HEAVIEST_MB,
} from '../../../../core/services/clone-cost-demo.service';
import { formatTime } from '../../../../core/utils/format-time';
import { CloneCostChartComponent } from '../../../../ui-primitives/clone-cost-chart.component';
import { DefaultButton } from '../../primitives/default-button.component';
import { cloneCostLine } from '../lesson-lines';
import { LessonStage } from '../lesson-stage.service';

/** The same box, whole and cut: what changes is how many objects there are to copy. */
const WAYS = [
  { name: '1 pedazo', pieces: 1 },
  { name: 'Mil pedazos', pieces: 1000 },
  { name: '200 mil pedacitos', pieces: 200_000 },
];
const MOST = WAYS[WAYS.length - 1].pieces;

/** Lesson 15: how long main is busy copying a box, by its weight and by its pieces. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-clone-cost-demo',
  host: { class: 'e-demo-body' },
  imports: [CloneCostChartComponent, DefaultButton],
  template: `
    @if (svc.error(); as error) {
      <p class="pp-callout e-foot e-danger" role="alert">El worker falló: {{ error }}</p>
    }
    <div class="c-toy">
      <div class="c-ways">
        @for (way of ways; track way.pieces) {
          <default-button variant="main" [disabled]="svc.running()" (pressed)="measure(way.pieces)">
            {{ way.name }}
          </default-button>
          <b>{{ time(way.pieces) }}</b>
        }
      </div>
      <wwp-clone-cost-chart [curves]="svc.curves()" [ruler]="svc.ruler()" [heaviest]="heaviest" />
    </div>
    <p class="e-sub">
      Cada punto es una caja más pesada. El número es lo que main tardó en copiar la última.
    </p>
  `,
  styles: `
    .c-toy {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 16px 28px;
    }
    .c-ways {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 3.8em;
      gap: 12px 16px;
      align-content: center;
      align-items: center;
    }
    b {
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }
    @container e-demo (max-width: 560px) {
      .c-toy {
        grid-template-columns: minmax(0, 1fr);
      }
      .c-ways {
        gap: 8px 16px;
      }
    }
  `,
})
export class CloneCostDemo {
  protected readonly svc = inject(CloneCostDemoService);
  private readonly example = inject(ExampleLayoutController).example;

  protected readonly ways = WAYS;
  protected readonly heaviest = HEAVIEST_MB;
  /** What the heaviest box of each curve took, in the order they were measured. */
  private readonly results = computed(() =>
    this.svc.curves().map(({ pieces, points }) => ({ pieces, ms: points[points.length - 1].ms })),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.svc.reset());
    inject(LessonStage).play({
      line: () =>
        cloneCostLine({
          running: this.svc.running(),
          last: this.results().at(-1) ?? null,
          before: this.results().at(-2) ?? null,
        }),
      done: () => !this.svc.running() && this.results().length > 1,
    });
  }

  protected measure(pieces: number): void {
    const example = this.example();
    if (example) void this.svc.measure(example, pieces, MOST);
  }

  protected time(pieces: number): string {
    const result = this.results().find((r) => r.pieces === pieces);
    return result ? formatTime(result.ms) : '';
  }
}
