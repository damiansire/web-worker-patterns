import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { MAX_LETTERS } from './intro.desk';
import type { PageParts } from './intro.play';
import type { Point } from './intro.props';

/**
 * "Tu página" in the entry level: a heart and a real field. What they show is only what main has
 * done so far, not what was touched or typed: that is waiting in his tray.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-intro-page',
  host: { '(click)': 'touched($event)' },
  template: `
    <section class="pg" aria-label="Tu página">
      <p class="top"><i></i><i></i><i></i> <b>tu página</b></p>
      <div class="body" [class.pp-iced]="iced()">
        <div class="target">
          <button
            #heart
            type="button"
            class="heart"
            [attr.aria-label]="'Me gusta, van ' + likes()"
            (click)="loved.emit()"
          >
            @for (n of [likes()]; track n) {
              <svg viewBox="-22 -24 44 40" aria-hidden="true">
                <path
                  d="M0 12C-17 -1 -20 -10 -15 -17C-11 -22 -3 -21 0 -14C3 -21 11 -22 15 -17C20 -10 17 -1 0 12Z"
                />
              </svg>
            }
            <b>{{ likes() }}</b>
          </button>
          @if (pointing()) {
            <svg class="hand" viewBox="0 0 60 78" aria-hidden="true">
              <path class="cuff" d="M20 60L46 56L50 74L24 78Z" />
              <path
                class="skin"
                d="M17 8a6.500 6.500 0 0 1 13 0V29L45 33Q54 36 53 45L51 55Q49 63 41 63H28Q21 63 17 57L6 42Q3 37 8 34Q12 32 16 37L17 38Z"
              />
            </svg>
          }
        </div>
        <label class="field">
          <span class="sr">Escribí algo en la página</span>
          <span class="shown" aria-hidden="true" [class.is-empty]="!typed()">{{
            typed() || 'Escribí algo…'
          }}</span>
          <input
            #field
            type="text"
            [attr.maxlength]="max"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            enterkeyhint="done"
            (input)="edited()"
            (keydown.enter)="field.blur()"
          />
        </label>
      </div>
    </section>
    <ng-content />
  `,
  styleUrl: './intro-page.component.scss',
})
export class IntroPage implements PageParts {
  readonly likes = input(0);
  readonly typed = input('');
  /** The page doesn't answer: main is busy. */
  readonly iced = input(false);
  /** A hand shows where to touch. */
  readonly pointing = input(false);
  readonly loved = output<void>();
  /** It was touched where there is nothing: on the screen, there. Main sees to that too. */
  readonly poked = output<Point>();
  readonly typing = output<{ before: string; after: string }>();

  protected readonly max = MAX_LETTERS;
  private readonly heart = viewChild.required<ElementRef<HTMLElement>>('heart');
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private last = '';

  constructor() {
    afterNextRender(() => this.write(this.typed()));
  }

  protected touched({ target, clientX, clientY }: MouseEvent): void {
    const what = target as Element;
    if (!what.closest('.pg') || what.closest('button, label')) return;
    this.poked.emit({ x: clientX, y: clientY });
  }

  protected edited(): void {
    const { value } = this.field().nativeElement;
    this.typing.emit({ before: this.last, after: value });
    this.last = value;
  }

  value(): string {
    return this.last;
  }

  write(text: string): void {
    this.field().nativeElement.value = text;
    this.last = text;
  }

  focus(what: 'heart' | 'field'): void {
    this[what]().nativeElement.focus({ preventScroll: true });
  }

  spot(what: 'heart' | 'field', letter = this.last.length): Point {
    const node = this[what]().nativeElement;
    const { left, top, width, height } = node.getBoundingClientRect();
    // The letters are as wide as each other, and they start after the padding.
    const each = parseFloat(getComputedStyle(node).fontSize) * 0.6;
    const x = what === 'heart' ? width / 2 : each * (1 + Math.max(1, letter));
    return { x: left + x, y: top + height / 2 };
  }
}
