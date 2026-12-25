import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PileBox } from '../../../core/services/worker-pool-demo.service';
import { hatOf } from './lesson-cast.component';

/**
 * The pile of boxes of lessons 09 and 10. Each one takes the color of the helmet and the number
 * of the worker that has it, and trembles until it is done. The taller, the more work.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-lesson-pile',
  host: { role: 'img', '[attr.aria-label]': 'summary()' },
  template: `
    @for (box of boxes(); track box.id) {
      <span
        [attr.data-hat]="hatOf(box.worker)"
        [class.is-held]="box.worker && !box.done"
        [style.--weight]="box.weight"
        >{{ box.worker }}</span
      >
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(var(--cols, 12), minmax(0, 1fr));
      gap: 8px;
      align-items: end;
    }
    span {
      display: grid;
      place-items: center;
      height: calc(1.2em + var(--weight) * 0.8em);
      border: 1.5px solid var(--ink);
      border-radius: 0.3em;
      /* The tape of a box that nobody opened yet. */
      --tape: color-mix(in srgb, var(--pp-sand), var(--ink) 16%);
      background: linear-gradient(var(--tape) 0 0) center top / 22% 0.7em no-repeat var(--pp-sand);
      line-height: 1;
      font-weight: 800;
    }
    span[data-hat] {
      background: var(--e-hat);
    }
    .is-held {
      animation: p-held 0.17s ease-in-out infinite alternate;
    }
    @keyframes p-held {
      from {
        transform: translateY(-3px) rotate(-3deg);
      }
      to {
        transform: translateY(-3px) rotate(3deg);
      }
    }
    @container e-demo (max-width: 560px) {
      :host {
        grid-template-columns: repeat(8, minmax(0, 1fr));
        gap: 6px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .is-held {
        animation: none;
        transform: translateY(-3px);
      }
    }
  `,
})
export class LessonPile {
  readonly boxes = input.required<readonly PileBox[]>();
  protected readonly hatOf = hatOf;
  protected readonly summary = computed(() => {
    const boxes = this.boxes();
    return `${boxes.length} cajas, ${boxes.filter((box) => box.done).length} hechas`;
  });
}
