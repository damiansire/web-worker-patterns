import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { DefaultPulseMonitor } from '../../primitives/default-pulse-monitor.component';
import { DefaultButton } from '../../primitives/default-button.component';

/** Lesson 04: the same count done by a worker and by main, with the pulse of the page. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-offload-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton, DefaultPulseMonitor],
  template: `
    @if (ctl.computeError(); as err) {
      <p class="pp-callout e-foot e-danger" role="alert">⚠ {{ err }}</p>
    }

    <div class="e-pat">
      <!-- La cara de main: durazno mientras late, roja y tiesa si se congela. -->
      <svg
        class="e-pat-face"
        viewBox="0 0 40 40"
        aria-hidden="true"
        [attr.data-phase]="ctl.computePhase()"
      >
        <circle cx="19" cy="19" r="16" />
        @if (ctl.computePhase() === 'main') {
          <path d="M11 13.5l5 5m0-5l-5 5M22 13.5l5 5m0-5l-5 5M13 26.5h12" />
        } @else {
          <path d="M14 14.5v3.6M24 14.5v3.6M12.5 23c3.4 4.6 9.6 4.6 13 0" />
        }
      </svg>
      <div class="e-pat-id">
        <div class="e-pat-name">Main</div>
        <div
          class="pp-tag e-pat-st"
          [class.pp-tag--green]="ctl.computePhase() === 'idle'"
          [class.pp-tag--violet]="ctl.computePhase() === 'worker'"
          [class.pp-tag--red]="ctl.computePhase() === 'main'"
          [attr.data-phase]="ctl.computePhase()"
        >
          @switch (ctl.computePhase()) {
            @case ('worker') {
              libre · un worker calcula aparte
            }
            @case ('main') {
              CONGELADO · nada responde
            }
            @default {
              tranquilo · la página responde
            }
          }
        </div>
      </div>
    </div>

    <default-pulse-monitor />

    <div class="e-nrow">
      <label class="e-nlabel" for="e-n">Contar los números primos hasta</label>
      <input #n id="e-n" class="e-input-n" type="number" value="500000" min="10000" step="100000" />
      <span class="e-nhint">más alto, más tiempo congelado</span>
    </div>

    <div class="e-two">
      <default-button
        variant="solid"
        [disabled]="ctl.computePhase() !== 'idle'"
        (pressed)="ctl.computeWorker(n.value)"
      >
        Que lo haga un worker
      </default-button>
      <default-button
        [disabled]="ctl.computePhase() !== 'idle'"
        (pressed)="ctl.computeMain(n.value)"
      >
        Que lo haga main
      </default-button>
    </div>

    @if (ctl.computePhase() === 'worker') {
      <p class="pp-callout e-foot">
        Calculando en otro hilo… {{ ctl.fmtNum(ctl.liveMs()) }} ms. Mirá el pulso: no se corta.
      </p>
    }
    <!-- The two results stay side by side: comparing them is the lesson. -->
    @if (ctl.computePhase() !== 'worker' && ctl.workerResult(); as r) {
      <p class="pp-callout pp-callout--green e-foot e-ok">
        <span class="e-ok-mark">✓</span> <b>Con el worker:</b> {{ ctl.fmtNum(r.count) }} primos en
        {{ ctl.fmtNum(r.ms) }} ms, contando lo que tardó en arrancar. La página nunca se congeló.
        @if (!ctl.mainResult()) {
          Ahora probá con main.
        }
      </p>
    }
    @if (ctl.mainResult(); as r) {
      <p class="pp-callout e-foot e-danger">
        <span class="e-bad-mark">✗</span> <b>Con main:</b> {{ ctl.fmtNum(r.count) }} primos en
        {{ ctl.fmtNum(r.ms) }} ms, y la página estuvo congelada todo ese tiempo.
        @if (!ctl.workerResult()) {
          Ahora probá con el worker.
        }
      </p>
    }
    @if (ctl.computePhase() !== 'worker' && !ctl.workerResult() && !ctl.mainResult()) {
      <p class="e-hint">
        La misma cuenta, de dos formas. Elegí una y mirá el pulso: es lo que main alcanza a dibujar.
      </p>
    }
  `,
  styles: `
    .e-pat {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .e-pat-face {
      flex: none;
      width: 40px;
      height: 40px;
      overflow: visible;
    }
    .e-pat-face circle {
      fill: var(--pp-peach-2);
      stroke: var(--ink);
      stroke-width: 1.8;
      /* La sombra dura de las piezas, sin desenfoque. */
      filter: drop-shadow(1.5px 2px 0 var(--ink));
    }
    .e-pat-face[data-phase='main'] circle {
      fill: var(--pp-red);
    }
    .e-pat-face path {
      fill: none;
      stroke: var(--ink);
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .e-pat-id {
      flex: 1;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 4px 10px;
      min-width: 0;
    }
    .e-pat-name {
      font-size: 14px;
      font-weight: 800;
    }
    .pp-tag.e-pat-st {
      padding-block: 2px;
      white-space: normal;
    }
    .e-nrow {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 10px;
    }
    .e-nlabel {
      font-size: 13px;
      font-weight: 700;
    }
    .e-nhint {
      color: var(--ink-muted);
      font-size: 12px;
    }
  `,
})
export class OffloadDemo {
  protected readonly ctl = inject(ExampleLayoutController);
}
