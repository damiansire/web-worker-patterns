import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  viewChild,
} from '@angular/core';
import { PHOTO, Picture } from '../../../../core/domain/workers/photo.pictures';
import { paintStrip, Strip } from '../../../../core/domain/workers/photo.worker.logic';
import { oldImage, PHOTO_NAMES } from './photo.print';

/**
 * A photo on the page: the old one and, over it, as much of it as is fixed. Main puts the strips
 * himself (`paint`); a worker gets the canvas (`lend`) and they appear with nobody's help. Once lent
 * it can't be taken back: each go needs a photo of its own.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-photo',
  host: { role: 'img', '[attr.aria-label]': "'Foto: ' + names[picture()]" },
  template: `
    <canvas #old [width]="size.width" [height]="size.height"></canvas>
    <canvas #fixed [width]="size.width" [height]="size.height"></canvas>
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      aspect-ratio: 8 / 5;
      overflow: hidden;
    }
    canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }
  `,
})
export class Photo {
  readonly picture = input.required<Picture>();

  protected readonly size = PHOTO;
  protected readonly names = PHOTO_NAMES;
  private readonly old = viewChild.required<ElementRef<HTMLCanvasElement>>('old');
  private readonly fixed = viewChild.required<ElementRef<HTMLCanvasElement>>('fixed');

  constructor() {
    // After the canvas got its size: that empties it.
    afterRenderEffect(() => {
      const image = oldImage(this.picture());
      this.old().nativeElement.getContext('2d')?.putImageData(image, 0, 0);
    });
  }

  /** Main fixed a strip: it is seen as soon as he lets go of the page. */
  paint(strip: Strip): void {
    const ctx = this.fixed().nativeElement.getContext('2d');
    if (ctx) paintStrip(ctx, strip);
  }

  /** For a worker to paint on it. Null if the browser can't: then he sends the strips. */
  lend(): OffscreenCanvas | null {
    return this.fixed().nativeElement.transferControlToOffscreen?.() ?? null;
  }
}
