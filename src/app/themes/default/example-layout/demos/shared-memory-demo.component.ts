import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { DefaultButton } from '../../primitives/default-button.component';

/** Lesson 12: the worker writes a memory that main reads, without messages. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-shared-memory-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton],
  template: `
    @if (!ctl.smSupported()) {
      <p class="pp-callout e-foot e-danger">
        Demo simulada: para compartir memoria de verdad, el servidor tiene que mandar las cabeceras
        COOP y COEP.
      </p>
    }
    <div class="e-sm">
      <div class="e-sm-side">
        <span class="pp-tag pp-tag--peach e-sm-who">Main</span>
        <span class="e-sub">lee →</span>
      </div>
      <div class="e-sm-cell">{{ ctl.smValue() }}</div>
      <div class="e-sm-side e-sm-r">
        <span class="pp-tag pp-tag--violet e-sm-who">Worker</span>
        <span class="e-sub">← escribe</span>
      </div>
    </div>
    <div class="e-meter">
      <div class="e-bar">
        <div class="e-bar-fill" [style.width.%]="ctl.smPct()"></div>
      </div>
      <p class="e-bar-label">
        Mensajes entre los dos: 0. Es la misma memoria: el worker la escribe y main la lee.
      </p>
    </div>
    <div class="e-send">
      <default-button variant="solid" [disabled]="ctl.smRunning()" (pressed)="ctl.startSm()">
        {{ ctl.smRunning() ? 'Contando… ' + ctl.smValue() + ' de ' + ctl.smTarget : 'Arrancar' }}
      </default-button>
      @if (ctl.smValue() && !ctl.smRunning()) {
        <default-button (pressed)="ctl.resetSm()">Reiniciar</default-button>
      }
    </div>
  `,
  styles: `
    .e-sm {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: 14px;
      padding: 4px 0 6px;
    }
    .e-sm-side {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 5px;
    }
    .e-sm-r {
      align-items: flex-end;
    }
    .e-sm-cell {
      min-width: 116px;
      padding: 10px 18px;
      border: 1.5px solid var(--ink);
      border-radius: 12px;
      background: var(--pp-well);
      box-shadow: var(--pp-pop);
      font-size: 56px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      line-height: 1;
      text-align: center;
    }

    /* A narrow demo card (a phone, or half a sheet): the panels are stacked. */
    @container e-demo (max-width: 420px) {
      .e-cmp {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    @container e-demo (max-width: 420px) {
      .e-sm {
        gap: 10px;
      }
      .e-sm-cell {
        min-width: 96px;
        padding: 10px 12px;
        font-size: 44px;
      }
    }
  `,
})
export class SharedMemoryDemo {
  protected readonly ctl = inject(ExampleLayoutController);
}
