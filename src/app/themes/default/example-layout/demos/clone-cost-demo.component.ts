import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { CloneCostChartComponent } from '../../../../ui-primitives/clone-cost-chart.component';
import { DefaultButton } from '../../primitives/default-button.component';

/** Lesson 15: how long a copy takes, by size and by how nested the data is. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-clone-cost-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton, CloneCostChartComponent],
  template: `
    @if (ctl.cloneError(); as err) {
      <p class="pp-callout e-foot e-danger" role="alert">⚠ {{ err }}</p>
    }

    <div class="e-cc-ctl">
      <label class="e-cc-field">
        <span
          >Tamaño: {{ ctl.fmtNum(ctl.ccSize()) }}
          {{ ctl.ccSize() === 1 ? 'registro' : 'registros' }}</span
        >
        <input
          type="range"
          min="500"
          max="20000"
          step="500"
          [value]="ctl.ccSize()"
          [disabled]="ctl.cloneRunning()"
          (input)="ctl.ccSize.set(+$any($event.target).value)"
          aria-label="Tamaño: cuántos registros se mandan"
        />
      </label>
      <label class="e-cc-field">
        <span
          >Complejidad: {{ ctl.ccDepth() }} {{ ctl.ccDepth() === 1 ? 'nivel' : 'niveles' }}</span
        >
        <input
          type="range"
          min="0"
          max="8"
          step="1"
          [value]="ctl.ccDepth()"
          [disabled]="ctl.cloneRunning()"
          (input)="ctl.ccDepth.set(+$any($event.target).value)"
          aria-label="Complejidad: cuántos objetos hay uno adentro del otro"
        />
      </label>
    </div>

    <div class="e-send">
      <default-button
        variant="solid"
        [disabled]="ctl.cloneRunning()"
        (pressed)="ctl.runCloneSweep()"
      >
        {{ ctl.cloneRunning() ? 'midiendo…' : 'Medir' }}
      </default-button>
      @if (ctl.cloneMeasurements().length && !ctl.cloneRunning()) {
        <default-button (pressed)="ctl.resetClone()">Reiniciar</default-button>
      }
    </div>

    <div class="e-cc-chart">
      <wwp-clone-cost-chart [points]="ctl.chartPoints()" />
    </div>

    @if (ctl.cloneLast(); as last) {
      <p class="pp-callout e-foot">
        En la medición más grande, {{ ctl.fmtBytes(last.serializedBytes) }} de datos con
        {{ ctl.cloneDepthRun() }} {{ ctl.cloneDepthRun() === 1 ? 'nivel' : 'niveles' }} tardaron
        {{ ctl.fmtMs(last.ms) }} ms en ir y volver.
      </p>
    } @else {
      <p class="e-hint">
        Elegí cuántos datos y qué tan anidados, y tocá Medir: salen mensajes cada vez más grandes y
        cada punto es lo que tardó uno en ir y volver.
      </p>
    }
  `,
  styles: `
    .e-cc-ctl {
      display: flex;
      flex-wrap: wrap;
      gap: 12px 20px;
    }
    .e-cc-field {
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex: 1 1 190px;
      color: var(--pp-ink-2);
      font-size: 12.5px;
      font-weight: 600;
    }
    .e-cc-field input[type='range'] {
      -webkit-appearance: none;
      appearance: none;
      width: 100%;
      height: 20px;
      background: transparent;
      cursor: pointer;
    }
    .e-cc-field input[type='range']:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .e-cc-field input[type='range']::-webkit-slider-runnable-track {
      height: 8px;
      border: 1px solid var(--pp-ink-2);
      border-radius: 5px;
      background: var(--pp-well);
    }
    .e-cc-field input[type='range']::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 16px;
      height: 16px;
      margin-top: -5px;
      border: 1.5px solid var(--ink);
      border-radius: 50%;
      background: var(--pp-green-2);
      box-shadow: 1px 1.5px 0 var(--ink);
    }
    .e-cc-field input[type='range']::-moz-range-track {
      height: 8px;
      border: 1px solid var(--pp-ink-2);
      border-radius: 5px;
      background: var(--pp-well);
    }
    .e-cc-field input[type='range']::-moz-range-thumb {
      width: 16px;
      height: 16px;
      border: 1.5px solid var(--ink);
      border-radius: 50%;
      background: var(--pp-green-2);
      box-shadow: 1px 1.5px 0 var(--ink);
    }
    .e-cc-chart {
      padding: 12px;
      border: 1px solid var(--pp-ink-2);
      border-radius: 10px;
      background: var(--pp-well);
      box-shadow: var(--pp-flat);
    }

    /* Tarjeta de demo angosta (celular, o media hoja): los paneles se apilan. */
    @container e-demo (max-width: 420px) {
      .e-cmp {
        grid-template-columns: minmax(0, 1fr);
      }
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
export class CloneCostDemo {
  protected readonly ctl = inject(ExampleLayoutController);
}
