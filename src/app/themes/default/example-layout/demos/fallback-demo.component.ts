import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { DefaultButton } from '../../primitives/default-button.component';

/** Lesson 13: the same count with a worker or, if there is none, in main. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-fallback-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton],
  template: `
    <p class="e-lim-cpu">¿Este navegador tiene workers? {{ ctl.degSupported() ? 'Sí' : 'No' }}</p>
    <div class="e-send">
      <default-button (pressed)="ctl.toggleFallback()">
        {{ ctl.degForce() ? '☑ hacer de cuenta que no hay' : '☐ hacer de cuenta que no hay' }}
      </default-button>
      <default-button variant="solid" [disabled]="ctl.degRunning()" (pressed)="ctl.runDeg()">
        {{ ctl.degRunning() ? 'Procesando…' : 'Procesar' }}
      </default-button>
      @if (ctl.degResult() && !ctl.degRunning()) {
        <default-button (pressed)="ctl.resetDeg()">Reiniciar</default-button>
      }
    </div>
    @if (ctl.degResult(); as r) {
      @if (r.path === 'worker') {
        <p class="pp-callout pp-callout--green e-foot e-ok">
          <span class="e-ok-mark">✓</span> Corrió en un worker: {{ ctl.fmtNum(r.value) }} primos en
          {{ ctl.fmtNum(r.ms) }} ms. La página no se congeló.
        </p>
      } @else {
        <p class="pp-callout e-foot e-danger">
          <span class="e-bad-mark">⚠</span> Plan B, corrió en main: {{ ctl.fmtNum(r.value) }} primos
          en {{ ctl.fmtNum(r.ms) }} ms. La página se congeló, pero el resultado es el mismo.
        </p>
      }
    } @else {
      <p class="e-hint">
        Tocá Procesar. Después marcá «hacer de cuenta que no hay» y repetí: el resultado es
        idéntico, pero la página se congela mientras calcula.
      </p>
    }
  `,
})
export class FallbackDemo {
  protected readonly ctl = inject(ExampleLayoutController);
}
