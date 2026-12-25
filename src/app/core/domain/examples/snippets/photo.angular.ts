import { InAngular } from '../code-flavor';
import { FIX_PHOTO_ANGULAR } from './fix-photo.angular';

/** The code of `photo.snippets.ts`, file by file, as it reads in Angular. */
export const PHOTO_ANGULAR: Record<string, InAngular> = {
  'en-un-worker.js': {
    file: 'foto-en-worker.ts',
    note: 'Mientras el worker arregla, el componente puede contar las franjas: main está libre para mostrarlo.',
    code: `import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';

@Component({
  selector: 'app-foto-en-worker',
  template: \`
    <!-- Con la foto ya puesta. -->
    <canvas #lienzo width="480" height="300"></canvas>
    <button (click)="arreglar()">Arreglar</button>
    <p>Franjas listas: {{ listas() }}</p>
  \`,
})
export class FotoEnWorker {
  readonly listas = signal(0);
  private readonly lienzo =
    viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');
  private readonly pincel = computed(
    () => this.lienzo().nativeElement.getContext('2d')!,
  );
  private readonly worker = new Worker(
    new URL('./foto.worker', import.meta.url),
    { type: 'module' },
  );

  constructor() {
    this.worker.onmessage = ({ data }) => {
      this.pincel().putImageData(data.franja, 0, data.y);
      this.listas.update((n) => n + 1);
    };
    inject(DestroyRef).onDestroy(() =>
      this.worker.terminate(),
    );
  }

  arreglar() {
    this.listas.set(0);
    const { width, height } = this.lienzo().nativeElement;
    this.worker.postMessage(
      this.pincel().getImageData(0, 0, width, height),
    );
  }
}`,
  },

  'en-main.js': {
    file: 'foto-en-main.ts',
    note: 'Los signals no evitan que se trabe: Angular también corre en main.',
    code: `import {
  Component,
  ElementRef,
  signal,
  viewChild,
} from '@angular/core';
import { arreglar } from './arreglar';

const ALTO = 10;

@Component({
  selector: 'app-foto-en-main',
  template: \`
    <!-- Con la foto ya puesta. -->
    <canvas #lienzo width="480" height="300"></canvas>
    <button (click)="arreglar()">Arreglar</button>
    <p>Franjas listas: {{ listas() }}</p>
  \`,
})
export class FotoEnMain {
  readonly listas = signal(0);
  private readonly lienzo =
    viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');

  arreglar() {
    const { width, height } = this.lienzo().nativeElement;
    const pincel =
      this.lienzo().nativeElement.getContext('2d')!;
    const foto = pincel.getImageData(0, 0, width, height);
    // Acá se traba todo, Angular incluido: del 0 va
    // derecho a la cuenta final.
    this.listas.set(0);
    for (let y = 0; y < height; y += ALTO) {
      const franja = arreglar(foto, y, y + ALTO);
      pincel.putImageData(franja, 0, y);
      this.listas.update((n) => n + 1);
    }
  }
}`,
  },

  'foto.worker.js': 'same',

  'arreglar.js': FIX_PHOTO_ANGULAR,
};
