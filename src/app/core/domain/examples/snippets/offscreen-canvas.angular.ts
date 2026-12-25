import { InAngular } from '../code-flavor';
import { OFFSCREEN_CANVAS_SNIPPETS } from './offscreen-canvas.snippets';
import { typed } from './typed';

/** The code of `offscreen-canvas.snippets.ts`, file by file, as it reads in Angular. */
export const OFFSCREEN_CANVAS_ANGULAR: Record<string, InAngular> = {
  'main.js': {
    file: 'reloj.ts',
    note: 'Hay que esperar a que el canvas exista: afterNextRender corre cuando Angular ya lo dibujó.',
    code: `import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';

@Component({
  selector: 'app-reloj',
  template: \`<canvas #lienzo width="240" height="240"></canvas>\`,
})
export class Reloj {
  private readonly lienzo =
    viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');
  private readonly worker = new Worker(
    new URL('./reloj.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    afterNextRender(() => {
      const canvas = this.lienzo().nativeElement;
      const cedido = canvas.transferControlToOffscreen();
      this.worker.postMessage({ canvas: cedido }, [cedido]);
    });
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }
}`,
  },

  'reloj.worker.js': typed('reloj.worker.js', OFFSCREEN_CANVAS_SNIPPETS['reloj.worker.js'], {
    'let lapiz': 'let lapiz: OffscreenCanvasRenderingContext2D',
    'cuadro(ahora)': 'cuadro(ahora: number)',
  }),
};
