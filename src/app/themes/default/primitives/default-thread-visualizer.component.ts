import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ThreadLane, ThreadSegment } from '../../../core/domain/thread-lane';
import { ThreadVisualizerContract } from '../../../ui-contracts/thread-visualizer.contract';

/**
 * ThreadVisualizer del theme `default`: un carril por hilo, sobre papel. Cada
 * carril es una cinta con borde de tinta; lo que hizo main va en durazno, lo
 * del worker en violeta y lo trabado en rojo, en rellenos planos.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-thread-visualizer',
  imports: [DecimalPipe],
  template: `
    <div class="e-viz">
      @for (lane of lanes(); track lane.id) {
        <div class="e-lane">
          <span class="e-lane-label">{{ lane.label }}</span>
          <div class="e-track">
            @for (seg of lane.segments; track $index) {
              <span class="e-seg" [attr.data-state]="seg.state" [style.flexGrow]="grow(seg)"></span>
            }
          </div>
        </div>
      }
      <p class="e-clock">elapsed · {{ elapsedMs() | number: '1.0-0' }} ms</p>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }
      .e-viz {
        display: grid;
        gap: 8px;
      }
      .e-lane {
        display: grid;
        grid-template-columns: minmax(52px, auto) minmax(0, 1fr);
        align-items: center;
        gap: 10px;
      }
      .e-lane-label {
        color: var(--pp-ink-2);
        font-size: 12px;
        font-weight: 700;
      }
      .e-track {
        display: flex;
        gap: 2px;
        height: 26px;
        padding: 3px;
        border: 1px solid var(--pp-ink-2);
        border-radius: 7px;
        background: var(--pp-well);
        box-shadow: var(--pp-flat);
        overflow: hidden;
      }
      .e-seg {
        flex: 1 1 0;
        min-width: 3px;
        background: var(--thread-idle);
        border-radius: 2px;
        animation: wwp-seg-in 0.18s ease-out;
        transform-origin: center;
      }
      .e-seg[data-state='main'] {
        background: var(--thread-main);
      }
      .e-seg[data-state='worker'] {
        background: var(--thread-worker);
      }
      .e-seg[data-state='blocked'] {
        background: var(--thread-blocked);
      }
      .e-clock {
        color: var(--ink-muted);
        font-size: 11.5px;
        font-weight: 600;
      }
    `,
  ],
})
export class DefaultThreadVisualizer implements ThreadVisualizerContract {
  readonly lanes = input<ThreadLane[]>([]);
  readonly elapsedMs = input<number>(0);

  protected grow(seg: ThreadSegment): number {
    return Math.max(1, seg.endMs - seg.startMs);
  }
}
