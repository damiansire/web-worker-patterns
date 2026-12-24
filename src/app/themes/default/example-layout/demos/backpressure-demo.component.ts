import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { DefaultButton } from '../../primitives/default-button.component';

/** Lesson 11: forty tasks sent at once, or a few at a time. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-backpressure-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton],
  template: `
    @if (ctl.bpError(); as err) {
      <p class="pp-callout e-foot e-danger" role="alert">⚠ {{ err }}</p>
    }
    <div class="e-cmp">
      <section class="e-col">
        <h3>Todo junto</h3>
        <p class="e-sub">las {{ ctl.bpTotal }} tareas de una vez</p>
        <default-button
          variant="solid"
          [disabled]="ctl.bpMode() !== 'idle'"
          (pressed)="ctl.runNaive()"
        >
          Mandar todo junto
        </default-button>
        @if (ctl.bpMode() === 'naive') {
          <p class="pp-callout e-foot">esperando respuesta: {{ ctl.bpPending() }}</p>
        } @else if (ctl.naivePeak(); as p) {
          <div class="e-bp-bar" data-kind="naive">
            <div class="e-bp-fill" [style.width.%]="ctl.bpPctOf(p)"></div>
          </div>
          <p class="pp-callout e-foot e-danger">
            Llegó a haber {{ p }} esperando a la vez. La que más esperó tardó
            {{ ctl.fmtNum(ctl.naiveMaxLatency() ?? 0) }} ms en volver.
          </p>
        } @else {
          <p class="e-hint">El worker hace de a una: las demás se amontonan en su fila.</p>
        }
      </section>

      <section class="e-col">
        <h3>De a poco</h3>
        <p class="e-sub">como mucho {{ ctl.bpWindow }} sin contestar</p>
        <default-button [disabled]="ctl.bpMode() !== 'idle'" (pressed)="ctl.runBackpressure()"
          >Mandar de a poco</default-button
        >
        @if (ctl.bpMode() === 'backpressure') {
          <p class="pp-callout e-foot">esperando respuesta: {{ ctl.bpPending() }}</p>
        } @else if (ctl.bpPeak(); as p) {
          <div class="e-bp-bar" data-kind="bp">
            <div class="e-bp-fill" [style.width.%]="ctl.bpPctOf(p)"></div>
          </div>
          <p class="pp-callout e-foot">
            Llegó a haber {{ p }} esperando a la vez. La que más esperó tardó
            {{ ctl.fmtNum(ctl.bpMaxLatency() ?? 0) }} ms en volver.
          </p>
        } @else {
          <p class="e-hint">
            Salen {{ ctl.bpWindow }} y, cuando vuelve una respuesta, sale la próxima. La fila no
            crece.
          </p>
        }
      </section>
    </div>
  `,
})
export class BackpressureDemo {
  protected readonly ctl = inject(ExampleLayoutController);
}
