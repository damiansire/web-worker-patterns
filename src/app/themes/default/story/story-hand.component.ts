import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { HAND, HAND_FOLDS, HAND_SLEEVE } from '../primitives/hand.art';
import type { Gesture } from './story.hand';

/**
 * The hand of the player, doing over a thing what there is to do with it, again and again until they
 * do it. It comes in a moment after what was said, so that it is read first, and it never takes a
 * touch. The tip of its finger is where this element is put, and it is about an `em` wide.
 *
 * Whoever puts it can turn it (`--turn`, and `--flip: -1` for it to come from the left) and says how
 * far it takes what it `drag`s (`--far-x`, `--far-y`): what goes inside is what it takes, seen with
 * the `--beat` of the hand.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-story-hand',
  host: { 'aria-hidden': 'true', '[attr.data-gesture]': 'gesture()' },
  template: `
    <span class="way">
      <ng-content />
      <span class="turn">
        <svg class="marks" viewBox="-30 -32 94 132">
          <path [attr.d]="marks" />
          <path [attr.d]="marks" />
        </svg>
        <svg class="hand" viewBox="-30 -32 94 132">
          <path class="sleeve" [attr.d]="sleeve" />
          <path [attr.d]="hand" />
          <path class="folds" [attr.d]="folds" />
        </svg>
      </span>
    </span>
  `,
  styleUrl: './story-hand.component.scss',
})
export class StoryHand {
  /** Without one it stays still: somebody else moves it. */
  readonly gesture = input<Gesture | null>(null);

  protected readonly hand = HAND;
  protected readonly folds = HAND_FOLDS;
  protected readonly sleeve = HAND_SLEEVE;
  /** Around the tip, when it touches. */
  protected readonly marks = 'M-15 -6L-25 -10M-5 -15L-9 -26M9 -14L15 -24';
}
