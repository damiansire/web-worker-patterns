import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { DefaultButton } from '../../primitives/default-button.component';

/** Lesson 05: a broken JSON fails inside the worker and main finds out. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-error-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton],
  template: `
    <div class="e-send">
      <default-button variant="solid" [disabled]="ctl.errorBusy()" (pressed)="ctl.sendOk()">
        Enviar JSON válido
      </default-button>
      <default-button [disabled]="ctl.errorBusy()" (pressed)="ctl.sendFail()"
        >Enviar JSON roto</default-button
      >
      @if (ctl.errorEvents().length) {
        <default-button (pressed)="ctl.resetErrors()">Reiniciar</default-button>
      }
    </div>
    @if (ctl.errorEvents().length) {
      <div class="e-dialogue">
        @for (ev of ctl.errorEvents(); track ev.id) {
          <div class="e-evt" [attr.data-status]="ev.status">
            <p class="e-evt-line">
              <span class="e-evt-mark">{{ ev.status === 'ok' ? '✓' : '✗' }}</span>
              <code class="e-evt-in">{{ ev.input }}</code>
            </p>
            @if (ev.status === 'ok') {
              <p class="e-evt-text">Bien leído: tiene {{ ev.keys }} claves.</p>
            } @else {
              <p class="e-evt-text e-evt-err">{{ ev.message }}</p>
            }
          </div>
        }
      </div>
      <p class="pp-callout e-foot">
        La página sigue andando y el worker también: podés mandarle más.
      </p>
    } @else {
      <p class="e-hint">
        Un JSON es un texto con datos. Mandá uno válido (✓ cuenta sus claves) y después uno roto (✗
        el error le llega a main).
      </p>
    }
  `,
})
export class ErrorDemo {
  protected readonly ctl = inject(ExampleLayoutController);
}
