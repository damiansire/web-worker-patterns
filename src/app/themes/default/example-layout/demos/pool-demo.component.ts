import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { WorkerPoolDemoService } from '../../../../core/services/worker-pool-demo.service';
import { formatTime } from '../../../../core/utils/format-time';
import { DefaultButton } from '../../primitives/default-button.component';
import { LessonBar } from '../lesson-bar.component';
import { poolLine } from '../lesson-lines';
import { LessonPile } from '../lesson-pile.component';
import { LessonStage } from '../lesson-stage.service';

/** 24 boxes, light and heavy ones mixed: that is why some workers do more boxes than others. */
const WEIGHTS = [1, 3, 1, 1, 2, 1, 1, 3, 2, 1, 1, 2, 3, 1, 1, 2, 1, 3, 1, 1, 2, 1, 1, 2];
const UNIT_MS = 120;
const TEAM = 4;
/** What one worker should take, more or less: the bars start with this scale and keep it. */
const ALL_MS = UNIT_MS * WEIGHTS.reduce((sum, weight) => sum + weight, 0);

/** Lesson 10: the same pile for one worker, or for four that share it. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-pool-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton, LessonBar, LessonPile],
  template: `
    @if (svc.error(); as error) {
      <p class="pp-callout e-foot e-danger" role="alert">Un worker falló: {{ error }}</p>
    }
    <default-lesson-pile [boxes]="svc.boxes()" />
    <div class="e-runs">
      @for (way of ways; track way.workers) {
        <default-button variant="worker" [disabled]="svc.team() > 0" (pressed)="run(way.workers)">
          {{ way.name }}
        </default-button>
        <default-lesson-bar
          [value]="time(way.workers)"
          [full]="longest()"
          [text]="label(way.workers)"
        />
      }
    </div>
    <p class="e-sub">
      El color y el número dicen quién hizo cada caja. Las más altas dan más trabajo.
    </p>
  `,
})
export class PoolDemo {
  protected readonly svc = inject(WorkerPoolDemoService);
  private readonly example = inject(ExampleLayoutController).example;

  protected readonly ways = [
    { name: 'Que las haga uno', workers: 1 },
    { name: 'Que las hagan cuatro', workers: TEAM },
  ];
  protected readonly longest = computed(() => Math.max(ALL_MS, ...this.svc.times().values()));

  constructor() {
    this.svc.pile(WEIGHTS);
    inject(DestroyRef).onDestroy(() => this.svc.reset());
    inject(LessonStage).play({
      line: () => poolLine({ team: this.svc.team(), one: this.time(1), four: this.time(TEAM) }),
      done: () => this.time(TEAM) !== null,
      workers: () => Array.from({ length: TEAM }, (_, i) => ({ n: i + 1, mood: this.mood(i + 1) })),
      crowd: true,
    });
  }

  protected run(workers: number): void {
    const example = this.example();
    if (example) this.svc.run(example, workers, UNIT_MS);
  }

  protected time(workers: number): number | null {
    return this.svc.times().get(workers) ?? null;
  }

  protected label(workers: number): string {
    const ms = this.time(workers);
    return ms === null ? '' : formatTime(ms);
  }

  private mood(n: number) {
    if (this.svc.boxes().some((box) => box.worker === n && !box.done)) return 'busy';
    return !this.svc.team() && this.time(TEAM) !== null ? 'glad' : 'idle';
  }
}
