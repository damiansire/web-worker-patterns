import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { freeAt, Pile } from '../../../../core/domain/box-round';
import { formatTime } from '../../../../core/utils/format-time';
import { hatOf } from '../lesson-cast.component';

/**
 * What each worker of a round did and when, one row each, inside the bar of that round: where a row
 * ends, its worker was left with nothing to do.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-pool-lanes',
  host: { role: 'img', '[attr.aria-label]': 'summary()' },
  template: `
    @for (block of blocks(); track block.id) {
      <span
        [attr.data-hat]="hatOf(block.worker)"
        [style.--row]="block.worker! - 1"
        [style.left.%]="block.left"
        [style.width.%]="block.width"
      ></span>
    }
  `,
  styles: `
    :host {
      position: absolute;
      inset: 2px 0;
    }
    span {
      position: absolute;
      top: calc(var(--row) * 25%);
      height: 25%;
      min-width: 3px;
      border: 1px solid var(--pp-ink-2);
      border-left-width: 0;
      background: var(--e-hat);
    }
  `,
})
export class PoolLanes {
  readonly pile = input.required<Pile>();
  readonly workers = input.required<number>();
  /** What fits from side to side, in ms: the same for every round. */
  readonly full = input.required<number>();
  /** Now, in ms from the start of the round: how far the ones that are open got. */
  readonly now = input(0);

  protected readonly hatOf = hatOf;
  protected readonly blocks = computed(() => {
    const percent = (ms: number) => (ms / this.full()) * 100;
    return this.pile()
      .filter(({ from }) => from !== null)
      .map(({ id, worker, from, to }) => ({
        id,
        worker,
        left: percent(from!),
        width: percent(Math.max(0, (to ?? this.now()) - from!)),
      }));
  });
  protected readonly summary = computed(() => {
    const pile = this.pile();
    if (!pile.length || pile.some(({ to }) => to === null)) return 'Todavía no hay nada medido';
    return Array.from({ length: this.workers() }, (_, i) => freeAt(pile, i + 1)!)
      .map((ms, i) => `El ${i + 1} terminó a los ${formatTime(ms)}`)
      .join('. ');
  });
}
