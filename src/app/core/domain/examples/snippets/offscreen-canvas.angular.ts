import { InAngular } from '../code-flavor';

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
    new URL('./clock.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    afterNextRender(() => {
      const canvas = this.lienzo().nativeElement;
      const offscreen = canvas.transferControlToOffscreen();
      this.worker.postMessage({ canvas: offscreen }, [offscreen]);
    });
    inject(DestroyRef).onDestroy(() => this.worker.terminate());
  }
}`,
  },

  'clock.worker.js': 'same',
};
