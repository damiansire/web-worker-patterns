import { Directive, ElementRef, inject, input } from '@angular/core';
import { CARTON } from './lesson-cast.art';

/**
 * A job in its carton: `<svg eCarton>`. Closed, nobody knows how heavy it is; done, it has the
 * color (`data-hat`) of the worker that did it. The drawing and its colors are the ones of the
 * cast, whose workers hold it too.
 */
@Directive({
  selector: 'svg[eCarton]',
  host: {
    class: 'e-carton',
    viewBox: '0 0 64 64',
    'aria-hidden': 'true',
    '[class.is-open]': 'open()',
    '[class.is-heavy]': 'heavy()',
    '[class.is-broken]': "gone() === 'broken'",
    '[class.is-endless]': "gone() === 'endless'",
    '[class.is-done]': 'done()',
  },
})
export class LessonCarton {
  readonly open = input(false);
  readonly heavy = input(false);
  /** It has something inside that goes wrong: a sheet torn in half, or a job without an end. */
  readonly gone = input<'broken' | 'endless' | null>(null);
  readonly done = input(false);

  constructor() {
    inject<ElementRef<SVGSVGElement>>(ElementRef).nativeElement.innerHTML = CARTON;
  }
}
