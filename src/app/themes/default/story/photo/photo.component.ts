import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  viewChild,
} from '@angular/core';
import { PHOTO, Picture } from '../../../../core/domain/workers/photo.pictures';
import { paintStrip, Strip } from '../../../../core/domain/workers/photo.worker.logic';
import { PHOTO_NAMES, printsOf } from './photo.print';

/**
 * A photo on the page: the old one and, over it, as much of it as is fixed. Main puts the strips
 * himself (`paint`); a worker gets the canvas (`lend`) and they appear with nobody's help. Once lent
 * it can't be taken back: each go needs a photo of its own. What he painted can be lost with him, so
 * it is painted again on a canvas that is only of the page (`keep`). One that was fixed another day
 * comes like that.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-photo',
  host: { role: 'img', '[attr.aria-label]': "'Foto: ' + names[picture()]" },
  template: `
    <img [src]="print()" alt="" />
    <canvas #canvas [width]="size.width" [height]="size.height"></canvas>
    <canvas #kept [width]="size.width" [height]="size.height"></canvas>
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      aspect-ratio: 8 / 5;
      overflow: hidden;
    }
    img,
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
  /** Nobody has to do anything with it. */
  readonly fixed = input(false);

  protected readonly size = PHOTO;
  protected readonly names = PHOTO_NAMES;
  protected readonly print = computed(
    () => printsOf(this.picture())[this.fixed() ? 'fixed' : 'old'],
  );
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly kept = viewChild.required<ElementRef<HTMLCanvasElement>>('kept');

  /** Main fixed a strip: it is seen as soon as he lets go of the page. */
  paint(strip: Strip): void {
    const ctx = this.canvas().nativeElement.getContext('2d');
    if (ctx) paintStrip(ctx, strip);
  }

  /** For a worker to paint on it. Null if the browser can't: then he sends the strips. */
  lend(): OffscreenCanvas | null {
    return this.canvas().nativeElement.transferControlToOffscreen?.() ?? null;
  }

  /** What a worker painted, once more over his: in Firefox, that one can go away with him. */
  keep(painted: readonly Strip[]): void {
    const ctx = this.kept().nativeElement.getContext('2d');
    if (ctx) for (const strip of painted) paintStrip(ctx, strip);
  }
}
