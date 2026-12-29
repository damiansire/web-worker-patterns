import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { svgEl } from '../scene/scene.svg';
import { drawJob, SCISSORS_SVG, TRASH_SVG } from './six.art';
import type { Job } from './six.deal';

/** Drawings that are put together by code: a box with its job, the scissors or the bin. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None, // its styles are the ones of the screen
  selector: 'default-six-art',
  template: '',
})
export class SixArtComponent {
  readonly job = input<Job>();
  readonly tool = input<'scissors' | 'trash'>();

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    effect(() => {
      const job = this.job();
      host.replaceChildren();
      // The same room for all of the boxes: the small ones look small.
      const viewBox = job ? '-100 -146 200 150' : '-56 -148 112 156';
      // `jh`: the colors of the scene, that the strap of a box is painted with.
      const g = svgEl(svgEl(host, 'svg', { class: 'jh', viewBox, 'aria-hidden': 'true' }), 'g');
      if (job) drawJob(g, job);
      else g.innerHTML = this.tool() === 'scissors' ? SCISSORS_SVG : TRASH_SVG;
    });
  }
}
