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
import { photoBox, printsOf } from '../photo/photo.print';
import { drawBox } from '../scene/scene.box';
import { Card, TAPS } from './minute.desk';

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
          @if (letter()) {
            <text class="min-letter" y="13" text-anchor="middle">{{ letter() }}</text>
          } @else {
            <path class="min-space" d="M-16 2V13H16V2" />
          }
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
          <rect class="min-print" x="-29" y="-19" width="58" height="37" rx="2" />
          <image [attr.href]="fixed()" x="-28" y="-18" width="56" height="35" />
        </svg>
      }
      @case ('huge') {
        <svg class="jh" viewBox="-78 -116 156 122" [style.--done]="taps() / all">
          <g #box></g>
        </svg>
      }
    }
  `,
})
export class MinuteCardComponent {
  readonly card = input.required<Card>();
  /** How many the huge one already got. */
  readonly taps = input(0);

  private readonly box = viewChild<ElementRef<SVGGElement>>('box');

  protected readonly letter = computed(() => {
    const card = this.card();
    return card.kind === 'key' ? card.label : '';
  });
  protected readonly fixed = computed(() => {
    const card = this.card();
    return card.kind === 'answer' ? printsOf(card.picture).fixed : '';
  });
  protected readonly all = TAPS;

  constructor() {
    afterNextRender(() => {
      const box = this.box()?.nativeElement;
      const card = this.card();
      if (box && card.kind === 'huge') drawBox(box, photoBox(card.picture));
    });
  }
}
