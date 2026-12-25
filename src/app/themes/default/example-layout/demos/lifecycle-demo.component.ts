import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { LifecycleDemoService } from '../../../../core/services/lifecycle-demo.service';
import { DefaultButton } from '../../primitives/default-button.component';
import { lifecycleLine } from '../lesson-lines';
import { LessonStage } from '../lesson-stage.service';

/** Seven seconds in all: time enough to cut it without hurrying. */
const STEPS = 10;

/** Lesson 06: a worker is born with its task, and terminate() cuts it in the middle. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-lifecycle-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton],
  template: `
    @if (svc.error(); as error) {
      <p class="pp-callout e-foot e-danger" role="alert">El worker falló: {{ error }}</p>
    }
    <div class="e-two">
      <default-button variant="main" [disabled]="svc.status() === 'running'" (pressed)="start()">
        Empezar
      </default-button>
      <default-button
        variant="main"
        [disabled]="svc.status() !== 'running'"
        (pressed)="svc.terminate()"
      >
        ¡Cortá!
      </default-button>
    </div>
    <div
      class="l-steps"
      role="progressbar"
      aria-label="La tarea"
      aria-valuemin="0"
      [attr.aria-valuemax]="steps.length"
      [attr.aria-valuenow]="svc.step()"
      [attr.data-status]="svc.status()"
    >
      @for (step of steps; track step) {
        <span [class.is-done]="step <= svc.step()" [class.is-now]="step === svc.step() + 1"></span>
      }
    </div>
  `,
  styles: `
    .l-steps {
      display: grid;
      grid-auto-columns: minmax(0, 1fr);
      grid-auto-flow: column;
      gap: 0.3em;
      height: 2.6em;
      margin-block: 0.3em 0.6em;
    }
    span {
      border: 1.5px solid var(--pp-line-strong);
      border-radius: 0.35em;
      background: #fffdf9;
    }
    .is-done {
      border-color: var(--ink);
      background: var(--pp-violet-2);
    }
    [data-status='running'] .is-now {
      border-color: var(--ink);
      background: repeating-linear-gradient(
        -45deg,
        var(--pp-violet) 0 0.4em,
        var(--pp-violet-tile) 0.4em 0.8em
      );
    }
    /* Lost with the worker, and drawn like it: only the place where they were. */
    [data-status='terminated'] :is(.is-done, .is-now) {
      border: 2px dashed var(--ink-muted);
      background: none;
    }
    [data-status='done'] .is-done {
      background: var(--pp-green-2);
    }
  `,
})
export class LifecycleDemo {
  protected readonly svc = inject(LifecycleDemoService);
  private readonly ctl = inject(ExampleLayoutController);
  protected readonly steps = Array.from({ length: STEPS }, (_, i) => i + 1);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.svc.reset());
    inject(LessonStage).play({
      line: () => lifecycleLine({ status: this.svc.status(), births: this.svc.births() }),
      done: () => this.svc.status() === 'terminated',
      workers: () => {
        const births = this.svc.births();
        return [
          {
            mood: this.svc.status() === 'running' ? 'busy' : 'gone',
            n: births > 1 ? births : undefined,
          },
        ];
      },
    });
  }

  protected start(): void {
    const example = this.ctl.example();
    if (example) this.svc.start(example, STEPS);
  }
}
