import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { WorkerPoolDemoService } from '../../../../core/services/worker-pool-demo.service';
import { formatTime } from '../../../../core/utils/format-time';
import { DefaultButton } from '../../primitives/default-button.component';
import { LessonBar } from '../lesson-bar.component';
import { limitsLine } from '../lesson-lines';
import { LessonPile } from '../lesson-pile.component';
import { LessonStage } from '../lesson-stage.service';

/** What the pile should take one worker alone, more or less. It is the scale of the bars. */
const ALONE_MS = 4000;
/** The most workers that "as many as fit" opens; then come twice as many. */
const MOST = 32;

/** Lesson 09: one pile for one worker, for as many as fit in this device and for twice that. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-limits-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton, LessonBar, LessonPile],
  template: `
    @if (svc.error(); as error) {
      <p class="pp-callout e-foot e-danger" role="alert">Un worker falló: {{ error }}</p>
    }
    <default-lesson-pile [boxes]="svc.boxes()" [style.--cols]="columns" />
    <div class="e-runs e-runs--short">
      @for (team of teams; track team) {
        <default-button variant="worker" [disabled]="svc.team() > 0" (pressed)="run(team)">
          {{ team === 1 ? '1 worker' : team + ' workers' }}
        </default-button>
        <default-lesson-bar [value]="time(team)" [full]="longest()" [text]="label(team)" />
      }
    </div>
    <p class="e-sub">
      Tu navegador dice que en este aparato
      {{ spots === 1 ? 'entra 1' : 'entran ' + spots }} a la vez.
    </p>
  `,
})
export class LimitsDemo {
  protected readonly svc = inject(WorkerPoolDemoService);
  private readonly example = inject(ExampleLayoutController).example;

  /** How many threads run at once here, as far as the browser tells. */
  protected readonly spots = navigator.hardwareConcurrency || 4;
  private readonly fit = Math.min(Math.max(2, this.spots), MOST);
  protected readonly teams = [1, this.fit, this.fit * 2];
  /** Enough for the biggest team to have a box each: the same ones for everybody. */
  private readonly boxes = Math.max(32, this.fit * 2);
  protected readonly columns = this.boxes > 40 ? 16 : this.boxes / 2;
  protected readonly longest = computed(() => Math.max(ALONE_MS, ...this.svc.times().values()));

  constructor() {
    this.svc.pile(Array(this.boxes).fill(1));
    inject(DestroyRef).onDestroy(() => this.svc.reset());
    const [one, fit, twice] = this.teams;
    inject(LessonStage).play({
      line: () =>
        limitsLine({
          team: this.svc.team(),
          boxes: this.boxes,
          fit,
          one: this.time(one),
          all: this.time(fit),
          twice: this.time(twice),
        }),
      done: () => this.teams.every((team) => this.time(team) !== null),
      workers: () => {
        const team = this.svc.team() || [...this.svc.times().keys()].at(-1) || 1;
        return Array.from({ length: team }, (_, i) => ({ n: i + 1, mood: this.mood(i + 1) }));
      },
      crowd: true,
    });
  }

  protected run(team: number): void {
    const example = this.example();
    if (example) this.svc.run(example, team, ALONE_MS / this.boxes);
  }

  protected time(team: number): number | null {
    return this.svc.times().get(team) ?? null;
  }

  protected label(team: number): string {
    const ms = this.time(team);
    return ms === null ? '' : formatTime(ms);
  }

  private mood(n: number) {
    return this.svc.boxes().some((box) => box.worker === n && !box.done) ? 'busy' : 'idle';
  }
}
