import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { DefaultButton } from '../../primitives/default-button.component';

/** Lesson 07: the same data handed over or copied, and who keeps it. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-transfer-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton],
  template: `
    <p class="e-bar-label">Lo que se manda: {{ ctl.transferMb }} MB de datos</p>
    @if (ctl.transferError(); as err) {
      <p class="pp-callout e-foot e-danger" role="alert">⚠ {{ err }}</p>
    }

    <div class="e-cmp">
      <section class="e-col">
        <h3>Transferir</h3>
        <p class="e-sub">cambia de dueño, sin copiar</p>
        <default-button
          variant="solid"
          [disabled]="ctl.transferBusy()"
          (pressed)="ctl.runTransfer()"
        >
          Transferir los datos
        </default-button>
        @if (ctl.transferResult(); as r) {
          <p class="pp-callout e-foot">
            <span class="e-ok-mark">✓</span> ida y vuelta: {{ ctl.fmtMs(r.ms) }} ms, sin copiar nada
          </p>
          <p class="pp-callout e-foot e-danger">
            A main no le quedó nada: 0 bytes. Ahora son del worker.
          </p>
        } @else {
          <p class="e-hint">
            Se entregan los datos tal cual. Es rápido, pero main se queda sin ellos.
          </p>
        }
      </section>

      <section class="e-col">
        <h3>Copiar</h3>
        <p class="e-sub">lo que hace postMessage si no le decís nada</p>
        <default-button [disabled]="ctl.transferBusy()" (pressed)="ctl.runClone()"
          >Copiar los datos</default-button
        >
        @if (ctl.cloneResult(); as r) {
          <p class="pp-callout e-foot">
            ida y vuelta: {{ ctl.fmtMs(r.ms) }} ms. Copió {{ r.mb }} MB al ir y otra vez al volver
          </p>
          <p class="pp-callout e-foot">Main conserva los suyos: {{ r.mb }} MB.</p>
        } @else {
          <p class="e-hint">
            Viaja una copia entera. Main se queda con los suyos, pero copiar lleva tiempo.
          </p>
        }
      </section>
    </div>
  `,
})
export class TransferDemo {
  protected readonly ctl = inject(ExampleLayoutController);
}
