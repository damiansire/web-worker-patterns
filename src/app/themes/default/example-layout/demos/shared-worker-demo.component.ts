import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { DefaultButton } from '../../primitives/default-button.component';

/** Lesson 08: one SharedWorker keeps a single count for every connection. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-shared-worker-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton],
  template: `
    <div class="e-sw-banner">
      <span class="pp-tag pp-tag--violet e-sw-id"
        >un solo worker: {{ ctl.swInstanceId() || '…' }}</span
      >
      <span class="pp-tag pp-tag--mint e-sw-clients"
        >clientes conectados: {{ ctl.swClients() }}</span
      >
      @if (!ctl.swSupported()) {
        <span class="pp-tag pp-tag--red e-sw-sim"
          >demo simulada: este navegador no tiene SharedWorker</span
        >
      }
    </div>
    <div class="e-cmp">
      @for (panel of ctl.swPanels(); track panel.label) {
        <section class="e-col">
          <h3>Conexión {{ panel.label }}</h3>
          <p class="e-sub">como si fuera otra pestaña</p>
          <div class="e-sw-count">{{ ctl.swCount() }}</div>
          <div class="e-send">
            <default-button variant="solid" (pressed)="ctl.swInc(panel.label)">+1</default-button>
            <default-button (pressed)="ctl.swReset(panel.label)">A cero</default-button>
            @if (ctl.swPanels().length > 1) {
              <default-button (pressed)="ctl.swClose(panel.label)">Cerrar</default-button>
            }
          </div>
          @if (panel.logs.length) {
            <div class="e-dialogue">
              @for (log of panel.logs.slice(-4); track log.id) {
                <div class="e-evt" data-status="ok">
                  <p class="e-evt-line">
                    la conexión <span class="e-evt-in">{{ log.by }}</span> lo dejó en
                    {{ log.count }}
                  </p>
                </div>
              }
            </div>
          } @else {
            <p class="e-hint">
              Sumá acá y mirá los otros paneles: cambian todos, porque es la misma cuenta.
            </p>
          }
        </section>
      }
    </div>
    <default-button (pressed)="ctl.swAdd()">Abrir otra conexión</default-button>
  `,
  styles: `
    .e-sw-banner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .pp-tag.e-sw-sim {
      padding-block: 2px;
      white-space: normal;
    }
    .e-sw-count {
      font-size: 52px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      line-height: 1;
    }
  `,
})
export class SharedWorkerDemo {
  protected readonly ctl = inject(ExampleLayoutController);
}
