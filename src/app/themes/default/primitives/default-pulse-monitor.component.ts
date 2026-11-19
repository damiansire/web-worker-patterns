import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';

/** El verde del pulso: el de las líneas finas del theme (el pastel no se lee sobre papel). */
const PULSE_GREEN = '#3fa456';
/** Cada cuántos px va una línea de la cuadrícula del papel. */
const GRID_STEP = 24;

/**
 * Electro del main thread (firma del theme `default`, ver dirección visual del
 * repo). Corre un loop de `requestAnimationFrame` en el hilo principal y dibuja
 * un pulso sobre papel cuadriculado. La clave: como VIVE en el main, cuando el
 * main se bloquea de verdad (cómputo síncrono), su propio rAF se frena y el
 * trazo se aplana solo: el demo *es* el fenómeno, no una simulación. El tramo
 * que el main estuvo trabado queda plano y en rojo (con su franja detrás) hasta
 * que sale de la tira, así se puede ver después del congelamiento; el latido
 * normal es verde.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-pulse-monitor',
  template: `<canvas
    #cv
    class="pm"
    width="720"
    height="120"
    role="img"
    [attr.aria-label]="ariaLabel()"
  ></canvas>`,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }
      .pm {
        display: block;
        width: 100%;
        height: 120px;
        background: var(--pp-green-tile);
        border: 1px solid var(--pp-ink-2);
        border-radius: 9px;
        box-shadow: var(--pp-flat);
      }
    `,
  ],
})
export class DefaultPulseMonitor {
  /** Etiqueta accesible del monitor. */
  readonly ariaLabel = input(
    'Pulso del hilo principal: late mientras la UI responde, se aplana si se bloquea',
  );

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  private readonly host = inject(ElementRef<HTMLElement>);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const cv = this.canvas().nativeElement;
      const ctx = cv.getContext('2d');
      if (!ctx) return;

      const W = cv.width;
      const H = cv.height;
      const mid = H * 0.55;
      // Una muestra por px: la altura del trazo y si el main estaba trabado.
      const heights: number[] = new Array(W).fill(mid);
      const frozen: boolean[] = new Array(W).fill(false);
      const css = getComputedStyle(this.host.nativeElement);
      const token = (name: string, fallback: string) =>
        css.getPropertyValue(name).trim() || fallback;
      const dead = token('--thread-blocked', '#e5534b');
      const deadBand = token('--pp-red', '#f8d5cf');
      const grid = token('--pp-grid', 'rgba(80, 60, 35, 0.09)');
      const baseline = token('--pp-green-line', '#c9d6b3');

      let last = -1;
      let beat = 0;
      let raf = 0;
      // Con la pestaña oculta el navegador frena el rAF: ese hueco no es un bloqueo.
      let wasHidden = false;
      const onVisibility = () => {
        wasHidden = true;
      };
      document.addEventListener('visibilitychange', onVisibility);

      const push = (y: number, isFrozen: boolean) => {
        heights.push(y);
        frozen.push(isFrozen);
        if (heights.length > W) {
          heights.shift();
          frozen.shift();
        }
      };

      /** Recorre la tira por tramos seguidos del mismo estado (vivo o trabado). */
      const eachRun = (visit: (from: number, to: number, isFrozen: boolean) => void) => {
        let start = 0;
        for (let i = 1; i <= frozen.length; i++) {
          if (i === frozen.length || frozen[i] !== frozen[start]) {
            visit(start, i, frozen[start]);
            start = i;
          }
        }
      };

      const draw = () => {
        ctx.clearRect(0, 0, W, H);

        // La franja de los tramos trabados, detrás de todo.
        ctx.fillStyle = deadBand;
        eachRun((from, to, isFrozen) => {
          if (isFrozen) ctx.fillRect(from, 0, to - from, H);
        });

        // El papel cuadriculado y la línea de base.
        ctx.lineWidth = 1;
        ctx.strokeStyle = grid;
        ctx.beginPath();
        for (let x = GRID_STEP; x < W; x += GRID_STEP) {
          ctx.moveTo(x + 0.5, 0);
          ctx.lineTo(x + 0.5, H);
        }
        for (let y = GRID_STEP; y < H; y += GRID_STEP) {
          ctx.moveTo(0, y + 0.5);
          ctx.lineTo(W, y + 0.5);
        }
        ctx.stroke();
        ctx.strokeStyle = baseline;
        ctx.beginPath();
        ctx.moveTo(0, mid);
        ctx.lineTo(W, mid);
        ctx.stroke();

        // El trazo: verde lo vivo, rojo lo trabado.
        ctx.lineWidth = 2.2;
        ctx.lineJoin = 'round';
        eachRun((from, to, isFrozen) => {
          // Arranca una muestra antes para que los tramos queden unidos.
          const first = Math.max(0, from - 1);
          ctx.beginPath();
          ctx.moveTo(first, heights[first]);
          for (let i = first + 1; i < to; i++) ctx.lineTo(i, heights[i]);
          ctx.strokeStyle = isFrozen ? dead : PULSE_GREEN;
          ctx.stroke();
        });
      };

      const frame = (now: number) => {
        // El primer cuadro y el de volver a la pestaña no tienen un hueco real.
        const gap = last < 0 || wasHidden ? 16 : now - last;
        last = now;
        wasHidden = false;
        // Un gap grande = el main estuvo bloqueado: rellenamos plano (flatline).
        if (gap > 60) {
          const n = Math.min(W, Math.round(gap / 16));
          for (let k = 0; k < n; k++) push(mid, true);
        }
        // Pulso periódico (pico + rebote) salvo que venga de un freeze.
        beat += gap;
        const phase = beat % 750;
        const y = phase < 40 ? mid - 36 : phase < 80 ? mid + 18 : mid + (Math.random() * 2 - 1);
        push(y, false);

        draw();
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
      destroyRef.onDestroy(() => {
        cancelAnimationFrame(raf);
        document.removeEventListener('visibilitychange', onVisibility);
      });
    });
  }
}
