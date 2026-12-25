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
    <div class="c-toy">
      <div class="c-ways">
        @for (way of ways; track way.pieces) {
          <div class="c-way">
            <default-button
              variant="main"
              [disabled]="svc.running()"
              (pressed)="measure(way.pieces)"
            >
              {{ way.name }}
            </default-button>
            <b>{{ time(way.pieces) }}</b>
          </div>
        }
      </div>
      <wwp-clone-cost-chart [curves]="svc.curves()" [ruler]="svc.ruler()" [heaviest]="heaviest" />
    </div>
    @if (svc.error(); as error) {
      <p class="pp-callout e-foot e-danger" role="alert">El worker falló: {{ error }}</p>
    } @else {
      <p class="e-sub">
        Cada punto es una caja más pesada. El número es lo que main tardó en copiar la última.
      </p>
    }
  `,
  styles: `
    @use '../small' as *;

    .c-toy {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 16px 28px;
    }
    .c-ways {
      display: grid;
      align-content: center;
      gap: 12px;
    }
    .c-way {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 3.8em;
      align-items: center;
      gap: 0 16px;
    }
    default-button {
      display: grid;
    }
    b {
      min-height: 1.45em;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }
    /* The three side by side, each one with its time under it. */
    @container e-demo (max-width: 560px) {
      .c-toy {
        grid-template-columns: minmax(0, 1fr);
        gap: 10px;
      }
      .c-ways {
        --e-pad: 0.3em;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
      }
      .c-way {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: 1fr auto;
        align-items: stretch;
        gap: 4px;
        line-height: 1.2;
        text-align: center;
      }
    }
    @include standing {
      wwp-clone-cost-chart {
        --cc-tall: clamp(5em, 100vh - 548px, 12em);
      }
    }
    @include lying {
      .c-toy {
        grid-template-columns: 150px minmax(0, 1fr);
        gap: 10px;
      }
      .c-ways {
        grid-template-columns: minmax(0, 1fr);
        gap: 6px;
      }
      .c-way {
        grid-template: auto / minmax(0, 1fr) 3.4em;
        align-items: center;
        gap: 6px;
        text-align: start;
      }
      wwp-clone-cost-chart {
        --cc-tall: calc(100vh - 264px);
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
