import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { drawBox, PRIMES_BOX } from '../scene/scene.box';
import { Card, TAPS } from './minute.desk';
import { totalText } from './minute.words';

/** What is drawn on a card of "Un minuto". The huge one is the box that main carries in the levels. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  selector: 'default-minute-card',
  host: { 'aria-hidden': 'true' },
  template: `
    @switch (card().kind) {
      @case ('heart') {
        <svg viewBox="-34 -34 68 68">
          <path
            class="min-love"
            transform="translate(0 4) scale(1.25)"
            d="M0 12C-17 -1 -20 -10 -15 -17C-11 -22 -3 -21 0 -14C3 -21 11 -22 15 -17C20 -10 17 -1 0 12Z"
          />
        </svg>
      }
      @case ('key') {
        <svg viewBox="-34 -34 68 68">
          <text class="min-letter" y="13" text-anchor="middle">{{ letter() }}</text>
        </svg>
      }
      @case ('poke') {
        <svg viewBox="-34 -34 68 68">
          <path
            class="min-finger"
            transform="translate(-20 -26) scale(0.7)"
            d="M17 8a6.500 6.500 0 0 1 13 0V29L45 33Q54 36 53 45L51 55Q49 63 41 63H28Q21 63 17 57L6 42Q3 37 8 34Q12 32 16 37L17 38Z"
          />
        </svg>
      }
      @case ('answer') {
        <svg viewBox="-34 -34 68 68">
          <text
            class="min-number"
            y="3"
            text-anchor="middle"
            textLength="54"
            lengthAdjust="spacingAndGlyphs"
          >
            {{ number() }}
          </text>
          <text class="min-unit" y="21" text-anchor="middle">primos</text>
        </svg>
      }
      @case ('huge') {
        <svg class="jh" viewBox="-78 -116 156 122">
          <g #box></g>
          <rect class="min-left" x="-74" y="-25" width="148" height="13" />
          <rect class="min-done" x="-74" y="-25" width="148" height="13" [style.scale]="share()" />
        </svg>
      }
    }
  `,
})
export class MinuteCardComponent {
  readonly card = input.required<Card>();
  /** How many taps the huge one already got. */
  readonly counted = input(0);

  private readonly box = viewChild<ElementRef<SVGGElement>>('box');

  protected readonly letter = computed(() => {
    const card = this.card();
    return card.kind === 'key' ? card.label : '';
  });
  protected readonly number = computed(() => {
    const card = this.card();
    return card.kind === 'answer' ? totalText(card.total) : '';
  });
  protected readonly share = computed(() => `${this.counted() / TAPS} 1`);

  constructor() {
    afterNextRender(() => {
      const box = this.box()?.nativeElement;
      if (box) drawBox(box, PRIMES_BOX);
    });
  }
}
