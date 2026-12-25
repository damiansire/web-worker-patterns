import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { SharedMemoryDemoService } from '../../../../core/services/shared-memory-demo.service';
import { DefaultButton } from '../../primitives/default-button.component';
import { LessonBar } from '../lesson-bar.component';
import { wallLine } from '../lesson-lines';
import { LessonStage } from '../lesson-stage.service';

/** About how long each brick takes. The slow one is to see both choosing the same. */
const PACE_MS = 70;
const SLOW_MS = 400;
const PER_ROW = 8;

/** Lesson 12: two workers paint the same wall, and the wall is a memory they share. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-shared-memory-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton, LessonBar],
  template: `
    <div class="w-wall" role="img" [attr.aria-label]="summary()">
      @for (hands of svc.wall(); track $index) {
        <span
          [style.grid-column]="place($index)"
          [class.is-left-out]="!hands.length && svc.last() && !busy()"
        >
          @for (hand of hands; track hand.painter) {
            <b [attr.data-hat]="hand.painter" [class.is-wet]="!hand.done">{{ hand.painter }}</b>
          }
        </span>
      }
    </div>
    <div class="e-runs">
      <default-button variant="worker" [disabled]="busy()" (pressed)="paint(false)">
        Sin turnos
      </default-button>
      <default-lesson-bar
        [value]="svc.painted().free ?? null"
        [full]="svc.wall().length"
        [text]="outOf(svc.painted().free)"
      />
      <default-button variant="worker" [disabled]="busy()" (pressed)="paint(true)">
        Con turnos
      </default-button>
      <default-lesson-bar
        [value]="svc.painted().turns ?? null"
        [full]="svc.wall().length"
        [text]="outOf(svc.painted().turns)"
      />
    </div>
    <div class="w-foot">
      <div class="w-why">
        @if (svc.last()?.turns === false) {
          <default-button [disabled]="busy()" (pressed)="paint(false, SLOW_MS)">
            ¿Por qué? Verlo lento
          </default-button>
        }
      </div>
      @if (svc.error(); as error) {
        <p class="pp-callout e-foot e-danger" role="alert">Un worker falló: {{ error }}</p>
      } @else {
        <p class="e-sub w-note" [class.is-over]="svc.last()">
          @if (svc.supported()) {
            Esto necesita un permiso del servidor. Si recién empezás, salteátelo.
          } @else {
            Acá falta un permiso del servidor: los dos pintores son de mentira, pero se pisan igual.
          }
        </p>
      }
    </div>
  `,
  styles: `
    @use '../small' as *;

    .w-wall {
      display: grid;
      grid-template-columns: repeat(${2 * PER_ROW + 1}, minmax(0, 1fr));
      gap: 5px;

      span {
        display: flex;
        height: 2.2em;
        border: 1.5px solid var(--ink);
        border-radius: 0.3em;
        background: var(--pp-sand);
        overflow: hidden;
      }
      .is-left-out {
        border: 2px dashed var(--pp-red-ink);
        background: var(--pp-red);
      }
      b {
        flex: 1;
        display: grid;
        place-items: center;
        background: var(--e-hat);
        font-weight: 800;
      }
      b + b {
        border-left: 1.5px solid var(--ink);
      }
      /* It is still at it. */
      .is-wet {
        background: color-mix(in srgb, var(--e-hat) 45%, var(--pp-well));
        animation: w-wet 0.2s ease-in-out infinite alternate;
      }
    }
    @keyframes w-wet {
      to {
        background: color-mix(in srgb, var(--e-hat) 85%, var(--pp-well));
      }
    }
    default-lesson-bar {
      --bar-text: 5em;
    }
    .w-foot {
      display: flex;
      flex-direction: row-reverse;
      align-items: center;
      justify-content: space-between;
      gap: 12px 1.6em;
    }
    .w-why {
      flex: none;
      min-height: 2.9em;
    }
    @container e-demo (max-width: 760px) {
      .w-foot {
        flex-direction: column;
        align-items: flex-start;
      }
    }
    @mixin tight {
      @include small {
        @content;
      }
      @include low {
        @content;
      }
    }
    /* Before the first round the note, and then the button in its place. */
    @include tight {
      .w-wall {
        gap: 4px;

        span {
          height: 1.9em;
        }
      }
      .w-foot {
        display: grid;
        align-items: center;

        > * {
          grid-area: 1 / 1;
        }
      }
      .w-why {
        z-index: 1;
      }
      .w-note.is-over {
        visibility: hidden;
      }
    }
    @include low {
      .w-wall span {
        height: 1.7em;
      }
    }
    @include lying {
      .w-wall {
        grid-column: 1;
        gap: 3px;
      }
      .w-foot {
        grid-column: 1;
      }
      .e-runs {
        grid-area: 1 / 2 / span 2;
      }
      .pp-callout + .w-wall + .e-runs {
        grid-row: 2 / span 2;
      }
      default-lesson-bar {
        --bar-text: 4.1em;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .w-wall .is-wet {
        animation: none;
      }
    }
  `,
})
export class SharedMemoryDemo {
  protected readonly svc = inject(SharedMemoryDemoService);
  private readonly example = inject(ExampleLayoutController).example;
  protected readonly SLOW_MS = SLOW_MS;

  protected readonly busy = computed(() => this.svc.painting() !== null);
  private readonly leftOut = computed(
    () => this.svc.wall().filter((hands) => !hands.length).length,
  );
  private readonly twice = computed(
    () => this.svc.wall().filter((hands) => hands.length > 1).length,
  );
  protected readonly summary = computed(
    () =>
      `Una pared de ${this.svc.wall().length} ladrillos: ${this.leftOut()} sin pintar y ${this.twice()} pintados dos veces`,
  );

  constructor() {
    const example = this.example();
    if (example) this.svc.open(example);
    inject(DestroyRef).onDestroy(() => this.svc.reset());
    inject(LessonStage).play({
      line: () => {
        const paint = this.svc.painting() ?? this.svc.last();
        return wallLine({
          painting: this.busy(),
          turns: !!paint?.turns,
          slow: paint?.paceMs === SLOW_MS,
          clash: this.twice() > 0,
          missing: this.svc.last() ? this.leftOut() : null,
        });
      },
      done: () => !!this.svc.last()?.turns,
      workers: () => [1, 2].map((n) => ({ n, brush: true, mood: this.mood() })),
    });
  }

  protected paint(turns: boolean, paceMs = PACE_MS): void {
    const example = this.example();
    if (example) void this.svc.paint(example, { turns, paceMs });
  }

  /** Every other row is half a brick to the side, like in any wall. */
  protected place(brick: number): string {
    const row = Math.floor(brick / PER_ROW);
    return `${(brick % PER_ROW) * 2 + 1 + (row % 2)} / span 2`;
  }

  protected outOf(painted: number | undefined): string {
    return painted === undefined ? '' : `${painted} de ${this.svc.wall().length}`;
  }

  private mood() {
    if (this.busy()) return 'painting';
    return this.svc.last()?.turns ? 'glad' : 'idle';
  }
}
