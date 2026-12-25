import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * How much one way of doing it took, next to the others: the bars of a demo share their scale,
 * so they can be compared. The color is `--bar`, how tall it is `--bar-tall` and the room for the
 * text `--bar-text`. What goes inside is drawn over the bar.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-lesson-bar',
  template: `
    <span class="b-track">
      @if (value(); as value) {
        <span class="b-fill" [style.width.%]="percent()"></span>
      }
      <ng-content />
    </span>
    <span class="b-text">{{ text() }}</span>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 0.8em;
      min-width: 0;
    }
    .b-track {
      position: relative;
      flex: 1;
      min-width: 0;
      height: var(--bar-tall, 2.2em);
      border: 1.5px solid var(--pp-ink-2);
      border-radius: 0.4em;
      background: #fffdf9;
      overflow: hidden;
    }
    .b-fill {
      display: block;
      min-width: 4px;
      height: 100%;
      border-right: 1.5px solid var(--pp-ink-2);
      background: var(--bar, var(--pp-violet-2));
      transition: width 0.25s ease-out;
    }
    .b-text {
      min-width: var(--bar-text, 3.6em);
      line-height: 1.35;
      white-space: pre-line;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }
    @media (prefers-reduced-motion: reduce) {
      .b-fill {
        transition: none;
      }
    }
  `,
})
export class LessonBar {
  readonly value = input.required<number | null>();
  /** The value that fills the whole bar: the same one for all of them. */
  readonly full = input.required<number>();
  readonly text = input('');
  protected readonly percent = computed(() => ((this.value() ?? 0) / this.full()) * 100);
}
