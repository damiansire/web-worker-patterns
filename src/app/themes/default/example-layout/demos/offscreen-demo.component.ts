import { ChangeDetectionStrategy, Component, inject, ElementRef, viewChild } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { DefaultButton } from '../../primitives/default-button.component';

/** Lesson 14: two clocks, one painted by a worker and one by main. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-offscreen-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton],
  template: `
    @if (!ctl.ocSupported()) {
      <p class="pp-callout e-foot e-danger">
        Demo simulada: este navegador no tiene OffscreenCanvas, así que los dos relojes los dibuja
        main.
      </p>
    }
    <div class="e-oc-ctl">
      <default-button variant="solid" [disabled]="ctl.ocRunning()" (pressed)="start()"
        >Iniciar los relojes</default-button
      >
      <default-button
        [disabled]="!ctl.ocRunning() || ctl.ocBlocked()"
        (pressed)="ctl.blockOffscreen()"
        >Congelar a main 2,5 s</default-button
      >
    </div>
    <div class="e-cmp">
      <section class="e-col e-col--worker">
        <h3>En un worker</h3>
        <p class="e-sub">lo dibuja otro hilo</p>
        <div class="e-oc-frame">
          <canvas
            #ocWorker
            class="e-oc-canvas"
            width="240"
            height="240"
            role="img"
            [attr.aria-label]="
              ctl.ocRunning() ? 'Reloj animado por un worker, fluido' : 'Reloj del worker, detenido'
            "
          ></canvas>
        </div>
        <p class="pp-callout e-foot">
          {{
            ctl.ocRunning()
              ? ctl.ocWorkerFps() + ' cuadros por segundo'
              : 'Tocá «Iniciar los relojes».'
          }}
        </p>
      </section>
      <section class="e-col e-col--main">
        <h3>En main</h3>
        <p class="e-sub">lo dibuja el hilo de la página</p>
        <div class="e-oc-frame" [class.e-oc-dead]="ctl.ocBlocked()">
          <canvas
            #ocMain
            class="e-oc-canvas"
            width="240"
            height="240"
            role="img"
            [attr.aria-label]="
              ctl.ocBlocked() ? 'Reloj del main, congelado' : 'Reloj animado por main'
            "
          ></canvas>
        </div>
        @if (ctl.ocBlocked()) {
          <p class="pp-callout e-foot e-danger" aria-live="polite">
            Main congelado: no dibuja nada.
          </p>
        } @else if (ctl.ocSkipped()) {
          <p class="pp-callout e-foot e-danger">
            Al volver se había perdido {{ ctl.fmtNum(ctl.ocSkipped()) }} cuadros.
          </p>
        } @else {
          <p class="pp-callout e-foot">
            {{
              ctl.ocRunning()
                ? ctl.ocMainFps() + ' cuadros por segundo'
                : 'Tocá «Iniciar los relojes».'
            }}
          </p>
        }
      </section>
    </div>
  `,
  styles: `
    /* El borde va por fuera, como sombra sin desenfoque: el canvas que dibuja
       el worker se compone aparte y a medio píxel tapaba un borde común. */
    .e-oc-frame {
      margin: 1.5px;
      border-radius: 10px;
      background: var(--pp-well);
      box-shadow: 0 0 0 1.5px var(--ink);
      line-height: 0;
      overflow: hidden;
    }
    .e-oc-canvas {
      display: block;
      width: 100%;
      height: auto;
      aspect-ratio: 1 / 1;
    }
    .e-oc-dead {
      box-shadow: 0 0 0 1.5px var(--thread-blocked);
      opacity: 0.55;
      filter: grayscale(0.7);
    }
  `,
})
export class OffscreenDemo {
  protected readonly ctl = inject(ExampleLayoutController);
  private readonly workerCanvas = viewChild<ElementRef<HTMLCanvasElement>>('ocWorker');
  private readonly mainCanvas = viewChild<ElementRef<HTMLCanvasElement>>('ocMain');

  protected start(): void {
    const wc = this.workerCanvas()?.nativeElement;
    const mc = this.mainCanvas()?.nativeElement;
    if (wc && mc) this.ctl.startOffscreen(wc, mc);
  }
}
