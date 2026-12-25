import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { Box } from '../../../../core/domain/workers/risky.worker.logic';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { ErrorDemoService, PATIENCE_MS } from '../../../../core/services/error-demo.service';
import { formatTime } from '../../../../core/utils/format-time';
import { DefaultButton } from '../../primitives/default-button.component';
import { LessonCarton } from '../lesson-carton.directive';
import { errorLine } from '../lesson-lines';
import { LessonStage, WorkerLook } from '../lesson-stage.service';
import { PatienceClock } from './patience-clock.component';

/** Something main got to know about a box. */
interface Heard {
  /** An answer, an error, or nothing at all. */
  mark?: '✓' | '✗' | '…';
  text: string;
  /** How long after it was sent. */
  at?: number;
}

const BOXES = [
  { box: 'heavy', name: 'La pesada' },
  { box: 'broken', name: 'La rota' },
  { box: 'endless', name: 'La sin fin' },
] as const;

/**
 * Lesson 05: three boxes, and what main gets to know about each one. The first takes a while and
 * says how it goes; the second one fails, which is known at once, and the same worker goes on with
 * the next one; about the last one nothing is ever known, and main has a clock for that.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-error-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton, LessonCarton, PatienceClock],
  template: `
    <div class="x-lab">
      <ul class="x-boxes">
        @for (row of boxes; track row.box) {
          <li>
            <default-button variant="main" [disabled]="isBusy()" (pressed)="send(row.box)">
              <span class="x-name">
                <svg
                  eCarton
                  [open]="true"
                  [heavy]="row.box === 'heavy'"
                  [gone]="row.box === 'heavy' ? null : row.box"
                ></svg>
                {{ row.name }}
              </span>
            </default-button>
            <div class="x-heard">
              @for (heard of heardOf(row.box); track heard.text) {
                <p>
                  <span class="x-mark" aria-hidden="true">
                    <span [class]="markClass(heard.mark)">{{ heard.mark }}</span>
                  </span>
                  {{ heard.text }}
                  @if (heard.at !== undefined) {
                    <span class="x-at">{{ formatTime(heard.at) }}</span>
                  }
                </p>
              }
            </div>
          </li>
        }
      </ul>
      @if (svc.error(); as error) {
        <p class="pp-callout e-foot e-danger x-raw" role="alert">El worker falló: {{ error }}</p>
      } @else {
        <p class="e-sub x-raw">
          @if (rawError(); as raw) {
            El error crudo: <code>{{ raw }}</code>
          }
        </p>
      }
      <div class="x-wait">
        <default-patience-clock [ms]="svc.silence()" [of]="PATIENCE_MS" />
        <b>La paciencia de main</b>
        <default-button variant="main" [disabled]="!svc.isWaiting()" (pressed)="fire()">
          Despedirlo
        </default-button>
      </div>
    </div>
  `,
  styles: `
    @use '../small' as *;

    .x-lab {
      display: grid;
      grid-template: 'boxes wait' auto 'raw wait' auto / minmax(0, 1fr) auto;
      gap: 10px 28px;
    }
    .x-boxes {
      grid-area: boxes;
      display: grid;
      gap: 10px;
      list-style: none;
    }
    li {
      display: grid;
      grid-template-columns: 12.4em minmax(0, 1fr);
      align-items: center;
      gap: 16px;
    }
    /* As wide as the longest one, so the boxes are one under the other. */
    .x-name {
      display: flex;
      align-items: center;
      gap: 0.6em;
      width: 9.2em;

      svg {
        flex: none;
        width: 2.5em;
        margin-block: -0.1em;
      }
    }
    .x-heard {
      display: grid;
      align-content: center;
      gap: 0.25em;
      min-height: 3.2em;
      border-bottom: 1.5px solid var(--pp-line-strong);
    }
    .x-heard p {
      display: flex;
      align-items: center;
      gap: 0.6em;
      line-height: 1.3;
    }
    .x-at {
      margin-left: auto;
      color: var(--ink-muted);
      font-size: var(--fs-label);
      white-space: nowrap;
    }
    /* Its place is there even if it is empty: what was said goes one under the other. */
    .x-mark {
      flex: none;
      width: 1.3em;
      text-align: center;
    }
    .x-mute {
      font-weight: 800;
    }
    .x-wait {
      grid-area: wait;
      display: grid;
      align-content: center;
      justify-items: center;
      gap: 0.6em;
    }
    default-patience-clock {
      width: 9em;
    }
    /* What the browser says is as long as it wants: its place is kept. */
    .x-raw {
      grid-area: raw;
      align-items: center;
      min-height: 4.2em;
      overflow-wrap: anywhere;

      code {
        font-family: var(--font-mono);
      }
    }
    @container e-demo (max-width: 680px) {
      .x-lab {
        column-gap: 20px;
      }
      li {
        --e-pad: 0.5em;
        grid-template-columns: 10.6em minmax(0, 1fr);
        gap: 10px;
        font-size: var(--fs-label);
      }
      .x-heard p {
        gap: 0.4em;
      }
      .x-wait b {
        width: min-content;
        min-width: 7.4em;
        text-align: center;
      }
      default-patience-clock {
        width: 7.6em;
      }
    }
    @container e-demo (max-width: 500px) {
      .x-lab {
        grid-template: 'boxes' auto 'raw' auto 'wait' auto / minmax(0, 1fr);
      }
      .x-wait {
        grid-template-columns: auto minmax(0, 1fr);
        justify-items: stretch;
        gap: 0.4em 14px;

        default-patience-clock {
          grid-row: 1 / 3;
          width: 84px;
        }
        b {
          align-self: end;
          width: auto;
          text-align: start;
        }
      }
    }
    @include standing {
      .x-lab,
      .x-boxes {
        gap: 8px;
      }
      li {
        --e-pad: 0.35em;
        grid-template-columns: 9.7em minmax(0, 1fr);
        gap: 7px;
      }
      .x-name {
        gap: 0.35em;
        width: auto;

        svg {
          width: 2.2em;
        }
      }
      .x-heard p {
        gap: 0.3em;
      }
      .x-raw {
        min-height: 2.8em;
      }
      .x-wait default-patience-clock {
        width: 66px;
      }
    }
    /* The three boxes side by side, and under each one what main got to know. */
    @include lying {
      .x-lab {
        grid-template: 'boxes boxes' auto 'wait raw' auto / auto minmax(0, 1fr);
        gap: 6px 12px;
      }
      .x-boxes {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
      }
      li {
        grid-template-columns: minmax(0, 1fr);
        align-content: start;
        gap: 4px;
        font-size: var(--fs-label);
      }
      .x-name {
        justify-content: center;
        width: auto;
      }
      .x-heard {
        align-content: start;
        min-height: 5.4em;
        border: 0;
      }
      .x-heard p {
        display: block;
      }
      .x-mark:has(> :empty) {
        display: none;
      }
      .x-wait {
        --e-pad: 0.45em;
        grid-template-columns: auto auto;
        justify-items: start;
        gap: 2px 8px;

        b {
          grid-column: 1 / -1;
          width: auto;
          font-size: var(--fs-label);
        }
        default-patience-clock {
          grid-row: auto;
          order: 1;
          width: 56px;
        }
        default-button {
          order: 2;
        }
      }
      .x-raw {
        align-self: center;
        min-height: 0;
        line-height: 1.25;
      }
    }
  `,
})
export class ErrorDemo {
  protected readonly svc = inject(ErrorDemoService);
  private readonly example = inject(ExampleLayoutController).example;
  private readonly stage = inject(LessonStage);

  protected readonly boxes = BOXES;
  protected readonly PATIENCE_MS = PATIENCE_MS;
  /** A box in the air, or a worker leaving and another one coming. */
  private readonly moving = signal(false);
  protected readonly isBusy = computed(() => this.moving() || this.svc.isWaiting());
  /** It was ended, but it is still on its way out: main has nobody yet. */
  private readonly leaving = signal(false);
  private readonly how = computed(() => this.svc.report()?.end?.how ?? null);
  private readonly all = computed(() =>
    BOXES.every(({ box }) => this.svc.reports()[box]?.end !== undefined),
  );
  /** The last error, as it came. */
  protected readonly rawError = computed(() => {
    const end = this.svc.reports().broken?.end;
    return end?.how === 'failed' ? end.message : null;
  });

  constructor() {
    this.open();
    inject(DestroyRef).onDestroy(() => this.svc.reset());
    this.stage.play({
      line: () =>
        errorLine({
          waiting: this.svc.isWaiting(),
          half: this.svc.report()?.halfAt !== undefined,
          late: this.svc.isLate(),
          how: this.how(),
          heavy: this.svc.box() === 'heavy',
          all: this.all(),
        }),
      done: () => this.all(),
      workers: () => [this.look()],
      touch: () => (this.svc.isWaiting() ? () => void this.fire() : null),
    });
  }

  private look(): WorkerLook {
    const worker = this.svc.worker();
    const n = worker > 1 ? worker : undefined;
    if (this.svc.isWaiting() || this.leaving()) {
      const box = this.svc.box();
      if (box === 'heavy') return { n, mood: 'busy', holds: 'heavy' };
      if (box === 'endless') return { n, mood: 'lost', holds: 'endless' };
    }
    const how = this.how();
    return { n, mood: how === 'done' ? 'glad' : how === 'failed' ? 'hurt' : 'idle' };
  }

  /** What main got to know about a box, as it arrived. */
  protected heardOf(box: Box): Heard[] {
    const { halfAt, end } = this.svc.reports()[box] ?? {};
    const all: Heard[] = [];
    if (halfAt !== undefined) all.push({ text: '«Por la mitad»', at: halfAt });
    else if (end?.how === 'fired' || (this.svc.box() === box && this.svc.isLate())) {
      all.push({ mark: '…', text: 'No me dijo nada.' });
    }
    if (end?.how === 'done') all.push({ mark: '✓', text: '«Terminé»', at: end.at });
    if (end?.how === 'failed') all.push({ mark: '✗', text: 'Tropezó leyendo los datos.' });
    if (end?.how === 'fired') all.push({ text: 'Lo despedí.', at: end.at });
    return all;
  }

  protected readonly formatTime = formatTime;
  protected readonly markClass = (mark: Heard['mark']) =>
    mark === '✓' ? 'e-ok-mark' : mark === '✗' ? 'e-bad-mark' : 'x-mute';

  protected async send(box: Box): Promise<void> {
    if (this.isBusy()) return;
    this.moving.set(true);
    this.open();
    await this.stage.fly({ from: 'main', carton: box });
    this.svc.send(box);
    this.moving.set(false);
  }

  /** It is cut at once; that it climbs down from there and another one comes up is for the eyes. */
  protected async fire(): Promise<void> {
    if (!this.svc.isWaiting() || this.moving()) return;
    this.moving.set(true);
    this.leaving.set(true);
    this.svc.fire();
    await this.stage.swap(() => {
      this.leaving.set(false);
      this.svc.hire();
    });
    this.moving.set(false);
  }

  /** The worker waits from the start. If its file did not load, another one is tried. */
  private open(): void {
    const example = this.example();
    if (example) this.svc.open(example);
  }
}
