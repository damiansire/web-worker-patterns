import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { MessageExchangeService } from '../../../../core/services/message-exchange.service';
import { formatNumber } from '../../../../core/utils/format-number';
import { DefaultButton } from '../../primitives/default-button.component';
import { messageLine } from '../lesson-lines';
import { LessonStage } from '../lesson-stage.service';

/** How many trips stay written down: enough to compare, without pushing anything. */
const KEPT = 3;

/** Lesson 03: a letter goes to the worker and its answer comes back. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-message-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton],
  template: `
    <div class="e-send">
      <input
        #field
        class="e-input"
        value="hola"
        maxlength="24"
        autocomplete="off"
        enterkeyhint="send"
        aria-label="Lo que le mandás al worker"
        (input)="empty.set(false)"
        (keydown.enter)="send()"
      />
      <default-button variant="main" [disabled]="traveling()" (pressed)="send()">
        Mandar
      </default-button>
    </div>
    @if (exchange.error(); as error) {
      <p class="pp-callout e-foot e-danger" role="alert">El worker falló: {{ error }}</p>
    }
    <div class="m-log">
      <p class="m-head">
        <span>lo que mandaste y lo que volvió</span>
        <span>ida y vuelta, con la espera incluida</span>
      </p>
      <ol>
        @for (trip of rows(); track $index) {
          <li>
            @if (trip) {
              <span class="m-text"
                >{{ trip.sent }} → <b>{{ trip.back }}</b></span
              >
              <span class="m-ms">{{ ms(trip.ms) }} ms</span>
            }
          </li>
        }
      </ol>
    </div>
  `,
  styles: `
    .m-log {
      font-size: var(--fs-label);
    }
    .m-head {
      display: flex;
      justify-content: space-between;
      gap: 1em;
      padding-bottom: 4px;
      color: var(--ink-muted);
      line-height: 1.3;

      :last-child {
        text-align: right;
      }
    }
    ol {
      border-top: 1.5px solid var(--pp-ink-2);
      font-size: var(--fs-body);
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      gap: 1em;
      height: 2.1em;
      border-bottom: 1px solid var(--pp-line-strong);
    }
    .m-text {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .m-ms {
      flex: none;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class MessageDemo {
  protected readonly exchange = inject(MessageExchangeService);
  private readonly example = inject(ExampleLayoutController).example;
  private readonly stage = inject(LessonStage);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

  protected readonly traveling = signal(false);
  protected readonly empty = signal(false);
  private readonly trips = signal<{ sent: string; back: string; ms: number }[]>([]);
  /** The lines are there before the letters: when an answer arrives, nothing moves. */
  protected readonly rows = computed(() => Array.from({ length: KEPT }, (_, i) => this.trips()[i]));

  constructor() {
    this.open();
    inject(DestroyRef).onDestroy(() => this.exchange.reset());
    this.stage.play({
      line: () =>
        messageLine({
          empty: this.empty(),
          failed: this.exchange.error() !== null,
          answered: this.trips().length > 0,
        }),
      done: () => this.trips().length > 0,
      workers: () => [{ mood: this.trips().length ? 'glad' : 'idle' }],
    });
  }

  /** The real trip takes about a millisecond: the drawing goes slower, to be seen. */
  protected async send(): Promise<void> {
    const input = this.field().nativeElement;
    const sent = input.value.trim();
    this.empty.set(!sent);
    if (!sent) return input.focus();
    if (this.traveling()) return;
    this.traveling.set(true);
    this.open();
    const answer = this.exchange.send(sent);
    await this.stage.fly({ from: 'main', text: sent });
    const reply = await answer;
    if (reply) {
      await this.stage.fly({ from: 'worker', text: reply.text });
      const trip = { sent, back: reply.text, ms: reply.roundTripMs };
      this.trips.update((trips) => [...trips, trip].slice(-KEPT));
    }
    this.traveling.set(false);
  }

  /** The worker waits from the start. If its file did not load, another one is tried. */
  private open(): void {
    const example = this.example();
    if (example) this.exchange.open(example);
  }

  protected ms(value: number): string {
    return formatNumber(value, value < 10 ? 1 : 0);
  }
}
