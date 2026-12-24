import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { ErrorDemoService, Outcome } from '../../../../core/services/error-demo.service';
import { DefaultButton } from '../../primitives/default-button.component';
import { errorLine } from '../lesson-lines';
import { LessonStage } from '../lesson-stage.service';

/** The same text, whole and cut short. */
const TEXTS = [
  { name: 'el roto', json: '{"nombre":"Ana","ed', letter: '{…' },
  { name: 'el bueno', json: '{"nombre":"Ana","edad":30}', letter: '{…}' },
];
type Text = (typeof TEXTS)[number];
/** How many attempts stay written down: enough to see one after the other. */
const KEPT = 3;

/** Lesson 05: a text cut short fails inside the worker, main finds out and the worker goes on. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-error-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton],
  template: `
    <div class="e-two">
      @for (text of texts; track text.name) {
        <default-button variant="main" [disabled]="traveling()" (pressed)="send(text)">
          <span class="x-task">
            <span>Mandar {{ text.name }}</span>
            <code>{{ text.json }}</code>
          </span>
        </default-button>
      }
    </div>
    <div>
      <ol class="x-log" aria-label="Lo que fue pasando">
        @for (row of rows(); track $index) {
          <li>
            @if (row) {
              <span [class]="row.outcome.ok ? 'e-ok-mark' : 'e-bad-mark'" aria-hidden="true">
                {{ row.outcome.ok ? '✓' : '✗' }}
              </span>
              <span>
                Con {{ row.name }}:
                @if (row.outcome.ok) {
                  contó {{ row.outcome.keys }} claves.
                } @else {
                  <b>no pudo leerlo.</b>
                }
              </span>
            }
          </li>
        }
      </ol>
      <p class="e-sub x-raw">
        @if (rawError(); as raw) {
          El navegador lo dice así: <code>{{ raw }}</code>
        }
      </p>
    </div>
  `,
  styles: `
    .x-task {
      display: grid;
      justify-items: center;
      padding: 0.15em 0;
      line-height: 1.35;

      code {
        font-family: var(--font-mono);
        font-size: var(--fs-label);
        font-weight: 500;
      }
    }
    .x-log {
      border-top: 1.5px solid var(--pp-ink-2);
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      gap: 0.6em;
      height: 2.1em;
      border-bottom: 1px solid var(--pp-line-strong);
    }
    /* What the browser says is as long as it wants: its place is kept. */
    .x-raw {
      min-height: 2.8em;
      margin-top: 0.6em;
      overflow-wrap: anywhere;

      code {
        font-family: var(--font-mono);
      }
    }
    @container e-demo (max-width: 420px) {
      .x-raw {
        min-height: 4.2em;
      }
    }
  `,
})
export class ErrorDemo {
  private readonly svc = inject(ErrorDemoService);
  private readonly stage = inject(LessonStage);

  protected readonly texts = TEXTS;
  protected readonly traveling = signal(false);
  private readonly attempts = signal<{ name: string; outcome: Outcome }[]>([]);
  protected readonly rows = computed(() =>
    Array.from({ length: KEPT }, (_, i) => this.attempts().slice(-KEPT)[i]),
  );
  private readonly last = computed(() => this.attempts().at(-1)?.outcome);
  /** The last error, as it came: it stays there while the worker goes on. */
  protected readonly rawError = signal<string | null>(null);
  /** The very same worker that failed did the next one. */
  private readonly survived = computed(() =>
    this.attempts().some((a, i, all) => a.outcome.ok && all.slice(0, i).some((b) => !b.outcome.ok)),
  );

  constructor() {
    const example = inject(ExampleLayoutController).example();
    if (example) this.svc.open(example);
    inject(DestroyRef).onDestroy(() => this.svc.reset());
    this.stage.play({
      line: () => errorLine({ last: this.last()?.ok ?? null, survived: this.survived() }),
      done: () => this.survived(),
      workers: () => {
        const last = this.last();
        return [{ mood: last ? (last.ok ? 'glad' : 'hurt') : 'idle' }];
      },
    });
  }

  protected async send({ name, json, letter }: Text): Promise<void> {
    if (this.traveling()) return;
    this.traveling.set(true);
    const answer = this.svc.run(json);
    await this.stage.fly({ from: 'main', text: letter });
    const outcome = await answer;
    if (outcome) {
      if (outcome.ok) await this.stage.fly({ from: 'worker', text: `${outcome.keys} claves` });
      else this.rawError.set(outcome.message);
      this.attempts.update((all) => [...all, { name, outcome }]);
    }
    this.traveling.set(false);
  }
}
