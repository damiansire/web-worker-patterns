import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import {
  BackpressureDemoService,
  FEW,
  Pace,
  Round,
} from '../../../../core/services/backpressure-demo.service';
import { formatTime } from '../../../../core/utils/format-time';
import { DefaultButton } from '../../primitives/default-button.component';
import { LessonBar } from '../lesson-bar.component';
import { backpressureLine } from '../lesson-lines';
import { LessonStage } from '../lesson-stage.service';

const WAYS: { pace: Pace; name: string }[] = [
  { pace: 'all', name: 'Mandarle todo junto' },
  { pace: 'few', name: `Mandarle de a ${FEW}` },
];
/** What a round should take, more or less: the bars start with this scale and keep it. */
const ROUND_MS = 4000;

/** Lesson 11: the same requests sent all at once or a few at a time, and an urgent one. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-backpressure-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton, LessonBar],
  template: `
    @if (svc.error(); as error) {
      <p class="pp-callout e-foot e-danger" role="alert">El worker falló: {{ error }}</p>
    }
    <div class="q-line" role="img" [attr.aria-label]="summary()">
      @for (one of svc.line(); track one.id) {
        <svg
          viewBox="0 0 28 21"
          [attr.data-at]="one.at"
          [class.is-urgent]="one.urgent"
          [class.is-held]="one.id === held()"
        >
          <rect x="1" y="1" width="26" height="19" rx="2.5" />
          <path [attr.d]="one.at === 'done' ? DONE : one.urgent ? URGENT : CLOSED" />
        </svg>
      }
    </div>
    <ul class="q-key e-sub">
      @for (item of key; track item.text) {
        <li>
          <svg viewBox="0 0 28 21" [attr.data-at]="item.at" [class.is-urgent]="item.urgent">
            <rect x="1" y="1" width="26" height="19" rx="2.5" />
            <path [attr.d]="item.urgent ? URGENT : CLOSED" />
          </svg>
          {{ item.text }}
        </li>
      }
    </ul>
    <div class="e-runs">
      @for (way of ways; track way.pace) {
        <default-button variant="main" [disabled]="svc.pace() !== null" (pressed)="run(way.pace)">
          {{ way.name }}
        </default-button>
        @let round = svc.rounds()[way.pace];
        <default-lesson-bar
          [value]="round?.totalMs ?? null"
          [full]="longest()"
          [text]="label(round)"
        >
          @if (round) {
            <span
              class="q-wait"
              [style.left.%]="(round.urgentFrom / longest()) * 100"
              [style.width.%]="(waited(round) / longest()) * 100"
            ></span>
          }
        </default-lesson-bar>
      }
    </div>
  `,
  styles: `
    .q-line {
      display: grid;
      grid-template-columns: repeat(20, minmax(0, 1fr));
      gap: 6px;
    }
    svg {
      display: block;
      overflow: visible;
    }
    rect,
    path {
      stroke: var(--ink);
      stroke-width: 1.5;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    path {
      fill: none;
    }
    [data-at='main'] rect {
      fill: var(--pp-peach);
    }
    [data-at='worker'] rect {
      fill: var(--pp-violet-2);
    }
    [data-at='done'] {
      rect {
        fill: #fffdf9;
        stroke: var(--pp-line-strong);
      }
      path {
        stroke: var(--ink-muted);
      }
    }
    .is-urgent {
      rect {
        fill: var(--pp-gold);
        stroke: var(--ink);
      }
      path {
        stroke: var(--ink);
        stroke-width: 3;
      }
    }
    .is-held {
      animation: q-held 0.17s ease-in-out infinite alternate;
    }
    @keyframes q-held {
      from {
        transform: translateY(-2px) rotate(-4deg);
      }
      to {
        transform: translateY(-2px) rotate(4deg);
      }
    }
    .q-key {
      display: flex;
      flex-wrap: wrap;
      gap: 0.3em 1.5em;

      li {
        display: flex;
        align-items: center;
        gap: 0.5em;
      }
      svg {
        width: 1.7em;
      }
    }
    default-lesson-bar {
      --bar: var(--pp-violet-2);
      --bar-text: 10.6em;
      min-height: 2.7em; /* its two lines */
    }
    .q-wait {
      position: absolute;
      inset-block: 0;
      border-inline: 1.5px solid var(--pp-ink-2);
      background: var(--pp-gold);
    }
    @container e-demo (max-width: 760px) {
      .q-line {
        grid-template-columns: repeat(10, minmax(0, 1fr));
        gap: 5px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .is-held {
        animation: none;
        transform: translateY(-2px);
      }
    }
  `,
})
export class BackpressureDemo {
  protected readonly svc = inject(BackpressureDemoService);
  private readonly example = inject(ExampleLayoutController).example;

  protected readonly ways = WAYS;
  protected readonly key = [
    { at: 'main', urgent: false, text: 'main' },
    { at: 'worker', urgent: false, text: 'fila del worker' },
    { at: 'main', urgent: true, text: 'urgente' },
  ];
  /** On the envelope: its flap, the mark of an urgent one, or that it was answered. */
  protected readonly CLOSED = 'M2 3 14 12 26 3';
  protected readonly URGENT = 'M14 5.5v5.5M14 15.5v.1';
  protected readonly DONE = 'm8.5 11 4 4 7-8.5';

  protected readonly longest = computed(() =>
    Math.max(ROUND_MS, ...Object.values(this.svc.rounds()).map(({ totalMs }) => totalMs)),
  );
  /** The one the worker is at. */
  protected readonly held = computed(() => this.svc.line().find(({ at }) => at === 'worker')?.id);
  protected readonly summary = computed(() => {
    const at = (where: string) => this.svc.line().filter((one) => one.at === where).length;
    return `${at('main')} pedidos los tiene main, ${at('worker')} están en la fila del worker y ${at('done')} ya están hechos`;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.svc.reset());
    inject(LessonStage).play({
      line: () =>
        backpressureLine({
          pace: this.svc.pace(),
          urgent: this.svc.line().some(({ urgent }) => urgent),
          ...this.svc.rounds(),
        }),
      done: () => !!this.svc.rounds().few,
      workers: () => [{ mood: this.svc.pace() ? 'busy' : this.svc.rounds().few ? 'glad' : 'idle' }],
    });
  }

  protected run(pace: Pace): void {
    const example = this.example();
    if (example) void this.svc.run(example, pace);
  }

  protected waited({ urgentFrom, urgentTo }: Round): number {
    return urgentTo - urgentFrom;
  }

  protected label(round: Round | undefined): string {
    return round
      ? `Urgente: ${formatTime(this.waited(round))}\nTodo: ${formatTime(round.totalMs)}`
      : '';
  }
}
