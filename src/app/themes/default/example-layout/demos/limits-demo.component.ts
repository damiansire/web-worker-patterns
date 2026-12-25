import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { openBox, Pile, tookOf } from '../../../../core/domain/box-round';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { WorkerPoolDemoService } from '../../../../core/services/worker-pool-demo.service';
import { everyFrame } from '../../../../core/utils/every-frame';
import { formatTime } from '../../../../core/utils/format-time';
import { DefaultButton } from '../../primitives/default-button.component';
import { limitsLine } from '../lesson-lines';
import { LessonStage } from '../lesson-stage.service';
import { LimitsTruck } from './limits-truck.component';

/** What a truck should take one worker alone, more or less. It is the length of the road. */
const ALONE_MS = 4000;
/** The most workers that "as many as fit" opens; then come twice as many. */
const MOST = 32;

/**
 * Lesson 09: three trucks with the same boxes, for one worker, for as many as fit in this device
 * and for twice that.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-limits-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton, LimitsTruck],
  template: `
    <div class="k-docks">
      @for (team of teams; track team) {
        <div class="k-dock">
          <default-limits-truck [pile]="pileOf(team)" [ms]="msOf(team)" [full]="longest()" />
          <default-button
            variant="worker"
            [disabled]="svc.running() !== null"
            (pressed)="run(team)"
            >{{ team === 1 ? '1 worker' : team + ' workers' }}</default-button
          >
          <span class="k-ms">{{ label(team) }}</span>
        </div>
      }
    </div>
    @if (svc.error(); as error) {
      <p class="pp-callout e-foot e-danger" role="alert">Un worker falló: {{ error }}</p>
    } @else {
      <p class="e-sub">
        Tu navegador dice que en este aparato
        {{ spots === 1 ? 'entra 1' : 'entran ' + spots }} a la vez.
      </p>
    }
  `,
  styles: `
    @use '../small' as *;

    .k-docks {
      display: grid;
      gap: 12px;
    }
    .k-dock {
      display: grid;
      grid-template: 'truck run' auto 'truck ms' auto / minmax(0, 11fr) minmax(0, 13fr);
      align-items: center;
      gap: 0 14px;

      default-limits-truck {
        grid-area: truck;
      }
      default-button {
        grid-area: run;
      }
    }
    .k-ms {
      grid-area: ms;
      min-height: 1.45em;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }
    @container e-demo (min-width: 560px) {
      .k-docks {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 28px;
      }
      .k-dock {
        grid-template: 'truck truck' auto 'run ms' auto / auto minmax(0, 1fr);
        gap: 12px 14px;
      }
    }
    @include lying {
      .k-docks {
        --e-pad: 0.3em;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
      }
      .k-dock {
        grid-template: 'truck' auto 'run' auto 'ms' auto / minmax(0, 1fr);
        gap: 6px;
        text-align: center;

        default-button {
          display: grid;
        }
      }
    }
  `,
})
export class LimitsDemo {
  protected readonly svc = inject(WorkerPoolDemoService);
  private readonly example = inject(ExampleLayoutController).example;

  /** How many threads run at once here, as far as the browser tells. */
  protected readonly spots = navigator.hardwareConcurrency || 4;
  private readonly fit = Math.min(Math.max(2, this.spots), MOST);
  protected readonly teams = [1, this.fit, this.fit * 2];
  /** Enough for the biggest team to have a box each: the same ones in every truck. */
  private readonly boxes: readonly number[] = Array(Math.max(32, this.fit * 2)).fill(1);

  private readonly now = signal(0);
  protected readonly longest = computed(() =>
    Math.max(ALONE_MS, ...this.teams.map((team) => this.msOf(team) ?? 0)),
  );

  constructor() {
    for (const team of this.teams) this.svc.lay(team, this.boxes);
    inject(DestroyRef).onDestroy(() => this.svc.reset());

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    effect((onCleanup) => {
      if (this.svc.running() === null || still) return;
      onCleanup(everyFrame(() => this.now.set(this.svc.time())));
    });

    const [one, fit, twice] = this.teams;
    inject(LessonStage).play({
      line: () =>
        limitsLine({
          team: Number(this.svc.running()),
          spots: this.spots,
          fit,
          one: this.took(one),
          all: this.took(fit),
          twice: this.took(twice),
        }),
      done: () => this.teams.every((team) => this.took(team) !== null),
      workers: () => {
        const team = this.last();
        const pile = this.pileOf(team);
        return Array.from({ length: team }, (_, i) =>
          openBox(pile, i + 1)
            ? { n: i + 1, mood: 'busy', holds: 'box' }
            : { n: i + 1, mood: 'idle' },
        );
      },
      crowd: true,
    });
  }

  /** The last team that was at it, or the one that is. */
  private readonly last = signal(1);

  protected run(team: number): void {
    const example = this.example();
    if (!example) return;
    this.now.set(0);
    this.last.set(team);
    this.svc.lay(team, this.boxes);
    this.svc.workFromLine(example, team, team, ALONE_MS / this.boxes.length);
  }

  protected pileOf(team: number): Pile {
    return this.svc.rounds().get(team) ?? [];
  }
  protected msOf(team: number): number | null {
    return this.svc.running() === team ? this.now() : this.took(team);
  }
  protected label(team: number): string {
    const ms = this.msOf(team);
    return ms ? formatTime(ms) : '';
  }

  private took(team: number): number | null {
    return tookOf(this.pileOf(team));
  }
}
