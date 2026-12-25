import { InAngular } from '../code-flavor';
import { FIX_PHOTO_ANGULAR } from './fix-photo.angular';

/** The code of `degradation.snippets.ts`, file by file, as it reads in Angular. */
export const DEGRADATION_ANGULAR: Record<string, InAngular> = {
  'main.js': {
    file: 'foto-vieja.ts',
    note: 'El componente le pide la foto a un servicio y no se entera de cuál de los dos la arregló.',
    code: `import {
  Component,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { ArregladorDeFotos } from './arreglador-de-fotos';

@Component({
  selector: 'app-foto-vieja',
  template: \`
    <!-- Con la foto ya puesta. -->
    <canvas #lienzo width="480" height="300"></canvas>
    <button (click)="arreglar()">Arreglar</button>
  \`,
})
export class FotoVieja {
  private readonly arreglador = inject(ArregladorDeFotos);
  private readonly lienzo =
    viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');

  async arreglar() {
    const { width, height } = this.lienzo().nativeElement;
    const pincel =
      this.lienzo().nativeElement.getContext('2d')!;
    const foto = pincel.getImageData(0, 0, width, height);
    const lista = await this.arreglador.arreglada(foto);
    pincel.putImageData(lista, 0, 0);
  }
}`,
  },

  'plan-b.js': {
    file: 'arreglador-de-fotos.ts',
    note: 'También sirve con SSR: en el servidor puede no haber Worker.',
    code: `import { Injectable } from '@angular/core';
import { arreglar } from './arreglar';

@Injectable({ providedIn: 'root' })
export class ArregladorDeFotos {
  async arreglada(foto: ImageData): Promise<ImageData> {
    if (typeof Worker !== 'undefined') {
      try {
        return await this.arreglarEnWorker(foto);
      } catch {
        // Hay workers, pero este no anduvo.
      }
    }
    // Plan B: el mismo trabajo, pero en main.
    return arreglar(foto);
  }

  private arreglarEnWorker(foto: ImageData) {
    return new Promise<ImageData>((lista, fallo) => {
      const worker = new Worker(
        new URL('./foto.worker', import.meta.url),
        { type: 'module' },
      );
      worker.onmessage = ({ data }) => {
        worker.terminate();
        lista(data);
      };
      worker.onerror = () => {
        worker.terminate();
        fallo();
      };
      worker.postMessage(foto);
    });
  }
}`,
  },

  'foto.worker.js': 'same',

  'arreglar.js': FIX_PHOTO_ANGULAR,
};
