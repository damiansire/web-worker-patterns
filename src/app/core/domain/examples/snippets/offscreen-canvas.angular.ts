import { InAngular } from '../code-flavor';
import { OFFSCREEN_CANVAS_SNIPPETS } from './offscreen-canvas.snippets';
import { typed } from './typed';

/** The code of `offscreen-canvas.snippets.ts`, file by file, as it reads in Angular. */
export const OFFSCREEN_CANVAS_ANGULAR: Record<string, InAngular> = {
  'main.js': {
    file: 'puente.ts',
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
  selector: 'app-puente',
  template: \`<canvas #lienzo (pointermove)="contar($event)"></canvas>\`,
})
export class Puente {
  private readonly lienzo =
    viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');
  private readonly worker = new Worker(
    new URL('./puente.worker', import.meta.url),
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

  // El dedo lo oye main, y se lo cuenta al worker.
  protected contar(e: PointerEvent): void {
    const dedo = { x: e.offsetX, y: e.offsetY };
    this.worker.postMessage({ dedo });
  }
}`,
  },

  'puente.worker.js': typed('puente.worker.js', OFFSCREEN_CANVAS_SNIPPETS['puente.worker.js'], {
    'let lapiz': 'let lapiz: OffscreenCanvasRenderingContext2D',
  }),
};
