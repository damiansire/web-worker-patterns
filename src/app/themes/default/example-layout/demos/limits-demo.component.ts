import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { DefaultButton } from '../../primitives/default-button.component';

/** Lesson 09: the same work with more and more workers at once. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-limits-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton],
  template: `
    <p class="e-lim-cpu">
      Tu computadora: {{ ctl.hardwareConcurrency() }} núcleos, según el navegador
    </p>
    <div class="e-send">
      <default-button variant="solid" [disabled]="ctl.limitRunning()" (pressed)="ctl.runLimits()">
        {{
          ctl.limitRunning()
            ? 'Midiendo con ' + ctl.currentWorkers() + '…'
            : 'Medir con 1, 2, 4, 8, 16 y 32 workers'
        }}
      </default-button>
      @if (ctl.limitRuns().length && !ctl.limitRunning()) {
        <default-button (pressed)="ctl.resetLimits()">Reiniciar</default-button>
      }
    </div>
    @if (ctl.limitError(); as err) {
      <p class="pp-callout e-foot e-danger" role="alert">⚠ {{ err }}</p>
    }
    @if (ctl.limitRuns().length) {
      <p class="e-sub">
        Cuántos workers a la vez, y cuánto tardaron en terminar todos. En rojo, más workers que
        núcleos:
      </p>
      <div class="e-lim">
        @for (run of ctl.limitRuns(); track run.workers) {
          <div class="e-lim-row" [attr.data-over]="run.workers > ctl.hardwareConcurrency()">
            <span class="e-lim-k">{{ run.workers }}</span>
            <div class="e-lim-bar">
              <div class="e-lim-fill" [style.width.%]="ctl.limitPct(run.ms)"></div>
            </div>
            <span class="e-lim-ms">{{ ctl.fmtNum(run.ms) }} ms</span>
          </div>
        }
      </div>
      @if (ctl.limitVerdict(); as v) {
        <p class="pp-callout e-foot">
          Con {{ v.workers }} workers a la vez se tardó {{ ctl.fmtNum(v.times, 1) }} veces lo que
          tarda uno solo. Si hubiera manos para todos, tardarían lo mismo que uno.
        </p>
      }
    } @else {
      <p class="e-hint">
        Cada worker hace el mismo trabajo. Mientras haya núcleos libres, muchos tardan lo mismo que
        uno; cuando no alcanzan, se turnan y el tiempo crece.
      </p>
    }
  `,
  styles: `
    .e-lim {
      display: grid;
      gap: 7px;
    }
    .e-lim-row {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 12px;
    }
    .e-lim-k {
      width: 30px;
      text-align: right;
      font-weight: 700;
    }
    .e-lim-bar {
      flex: 1;
    }
    .e-lim-ms {
      width: 62px;
      color: var(--ink-muted);
    }
  `,
})
export class LimitsDemo {
  protected readonly ctl = inject(ExampleLayoutController);
}
