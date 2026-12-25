import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { ExampleTerm } from '../../../core/domain/examples/example-content.model';

/**
 * The words of a lesson, in sight and to be touched: each one explains itself right there,
 * one at a time. Next to them if there is room; if not, below.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-lesson-words',
  template: `
    <h2 class="w-title">Palabras</h2>
    <ul class="w-list">
      @for (t of terms(); track t.term) {
        <li>
          <button
            type="button"
            class="pp-btn w-word"
            [attr.aria-expanded]="open() === t.term"
            (click)="open.set(open() === t.term ? null : t.term)"
          >
            ¿{{ t.term }}?
          </button>
        </li>
      }
    </ul>
    <!-- The line is always there: a word that explains itself does not push the toy. -->
    <p class="w-means" aria-live="polite">
      @if (shown(); as t) {
        <b>{{ t.term }}</b
        >: {{ t.meaning }}
      } @else {
        <span class="w-hint">Tocá una y te cuento qué es.</span>
      }
    </p>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
      min-width: 0;
      container: words / inline-size;
    }
    .w-title {
      font-size: var(--fs-label);
      font-weight: 800;
    }
    .w-list {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      list-style: none;
    }
    .w-word {
      min-height: 36px;
      border-radius: 999px;
      font-size: var(--fs-label);
    }
    .w-word[aria-expanded='true'] {
      border: 1.5px solid var(--ink);
      background: var(--pp-sand);
      font-weight: 800;
    }
    .w-means {
      flex: 1 1 26em;
      min-width: 0;
      font-size: var(--fs-body);
      line-height: 1.4;
    }
    .w-hint {
      color: var(--ink-muted);
    }
    @media (pointer: coarse) {
      .w-word {
        min-height: 44px;
      }
    }
  `,
})
export class LessonWords {
  readonly terms = input.required<readonly ExampleTerm[]>();
  /** Another lesson, other words: all of them closed again. */
  protected readonly open = linkedSignal<readonly ExampleTerm[], string | null>({
    source: this.terms,
    computation: () => null,
  });
  protected readonly shown = computed(() => this.terms().find((t) => t.term === this.open()));
}
