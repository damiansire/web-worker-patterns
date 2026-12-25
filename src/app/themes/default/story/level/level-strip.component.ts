import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { PICTURES } from '../story.pictures';

/** Less than this is resting a finger on it. */
export const SLID_PX = 12;

/**
 * A film with the drawing of every level and lesson, that slides with the finger or the wheel. It
 * is an ordinary list with `overflow` and not a line of script: that is why it goes on sliding with
 * main busy. It goes down; where the page is low and there is a finger to slide it, sideways.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-level-strip',
  host: {
    tabindex: '0',
    role: 'group',
    'aria-label': 'Una tira de dibujos que se desliza',
    '(scroll)': 'follow()',
  },
  template: `
    <div class="film">
      @for (picture of pictures; track $index) {
        <svg viewBox="-3 -3 38 38" aria-hidden="true">
          @for (piece of picture; track $index) {
            <path [attr.data-fill]="piece[0]" [attr.d]="piece[1]" />
          }
        </svg>
      }
    </div>
  `,
  styleUrl: './level-strip.component.scss',
})
export class LevelStrip {
  /** Somebody slid it already: they know how. */
  readonly moved = signal(false);

  protected readonly pictures = Object.values(PICTURES);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private start = 0;

  /** How far it was slid, in px. */
  at(): number {
    const { scrollTop, scrollLeft } = this.host.nativeElement;
    return scrollTop + scrollLeft;
  }

  /** To the middle of the film: from there it slides both ways. */
  rewind(): void {
    const strip = this.host.nativeElement;
    strip.scrollTop = (strip.scrollHeight - strip.clientHeight) / 2;
    strip.scrollLeft = (strip.scrollWidth - strip.clientWidth) / 2;
    this.start = this.at();
    this.moved.set(false);
  }

  protected follow(): void {
    if (Math.abs(this.at() - this.start) > SLID_PX) this.moved.set(true);
  }
}
