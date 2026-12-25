import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';

/**
 * The "?" of a room: it puts a sign on each thing, and takes them away. If something is new, it
 * says what.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-ask-button',
  template: `
    <button
      #button
      type="button"
      class="pp-btn pp-btn--icon"
      [disabled]="off()"
      [attr.aria-expanded]="open()"
      [attr.aria-label]="'Qué es cada cosa' + (news() ? '. Nuevo: ' + news() : '')"
      title="Qué es cada cosa"
      (click)="pressed.emit($event)"
    >
      @if (news(); as name) {
        <span aria-hidden="true">Nuevo: {{ glued(name) }}</span>
      }
      @if (open()) {
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5L19 19M19 5L5 19" /></svg>
      } @else {
        <b aria-hidden="true">?</b>
      }
    </button>
  `,
  styleUrl: './ask-button.component.scss',
})
export class AskButton {
  readonly open = input(false);
  /** What wasn't in the room before. */
  readonly news = input<string | null>(null);
  readonly off = input(false);
  readonly pressed = output<MouseEvent>();

  private readonly button = viewChild.required<ElementRef<HTMLElement>>('button');

  /** If what has the focus is about to go away with the signs, the focus comes back here. */
  takeBack(leaving: string): void {
    if (document.activeElement?.closest(leaving)) {
      this.button().nativeElement.focus({ preventScroll: true });
    }
  }

  /** The name of the thing in one line, even where «Nuevo» goes in another one. */
  protected glued(name: string): string {
    return name.replace(' ', '\xa0');
  }
}
