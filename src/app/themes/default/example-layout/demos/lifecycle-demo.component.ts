import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { DefaultButton } from '../../primitives/default-button.component';

/** Lesson 06: a task that can be cut in the middle with terminate(). */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-lifecycle-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton],
  template: `
    <div class="e-send">
      <default-button
        variant="solid"
        [disabled]="ctl.lifeStatus() === 'running'"
        (pressed)="ctl.startLife()"
      >
        Iniciar tarea
      </default-button>
      <default-button [disabled]="ctl.lifeStatus() !== 'running'" (pressed)="ctl.terminateLife()">
        Terminar
      </default-button>
      @if (ctl.lifeStatus() !== 'idle') {
        <default-button (pressed)="ctl.resetLife()">Reiniciar</default-button>
      }
    </div>

    <div class="e-meter">
      <div class="e-bar" [attr.data-status]="ctl.lifeStatus()">
        <div class="e-bar-fill" [style.width.%]="ctl.lifePct()"></div>
      </div>
      @if (ctl.lifeSteps()) {
        <p class="e-bar-label">paso {{ ctl.lifeStep() }} de {{ ctl.lifeSteps() }}</p>
      }
    </div>

    @switch (ctl.lifeStatus()) {
      @case ('idle') {
        <p class="e-hint">
          Iniciá la tarea: el worker avanza de a un paso. Tocá Terminar antes de que llegue al final
          y mirá qué pasa.
        </p>
      }
      @case ('running') {
        <p class="pp-callout e-foot">El worker está trabajando y cuenta por qué paso va.</p>
      }
      @case ('terminated') {
        <p class="pp-callout e-foot e-danger">
          Lo cortaste en el paso {{ ctl.lifeStep() }} de {{ ctl.lifeSteps() }}. Lo que estaba
          haciendo se perdió y ese worker ya no existe: «Iniciar tarea» crea otro.
        </p>
      }
      @case ('done') {
        <p class="pp-callout e-foot">
          Llegó al final, {{ ctl.lifeSteps() }} de {{ ctl.lifeSteps() }}, y se cerró solo con
          close().
        </p>
      }
    }
  `,
})
export class LifecycleDemo {
  protected readonly ctl = inject(ExampleLayoutController);
}
