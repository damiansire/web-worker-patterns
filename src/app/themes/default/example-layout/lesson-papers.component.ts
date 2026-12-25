import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** A request that nobody attended yet. `at`: when it was asked; there are no two at once. */
export interface Paper {
  at: number;
  text: string;
}

/** Every letter is as wide as the others: how big they can be, up to `most`, to fit in `width`. */
export const fontFor = (text: string, most: number, width: number) =>
  Math.min(most, width / (0.61 * text.length));

/** In units of the drawing: from one paper to the next, and how high a pile can get. */
const STEP = 23;
const TALLEST = 6 * STEP;

/**
 * Requests that wait, on paper, in the drawing of whoever has them: `<g ePapers>` inside its
 * `<svg>`. The one at the bottom is the next to go, and the others come down. Where they are is
 * up to the cast (`lesson-cast.component.scss`): on the worker, or in the hands of main.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'g[ePapers]',
  host: { class: 'e-papers' },
  template: `
    @for (paper of papers(); track paper.at; let i = $index) {
      <svg:g class="e-paper" [style.transform]="'translateY(' + -i * step() + 'px)'">
        <svg:g class="e-paper-in">
          <svg:rect x="-52" y="-22" width="104" height="22" rx="3" />
          <svg:text
            y="-5.5"
            text-anchor="middle"
            [style.font-size.px]="fontFor(paper.text, 18, 98)"
          >
            {{ paper.text }}
          </svg:text>
        </svg:g>
      </svg:g>
    }
  `,
  styles: `
    .e-paper {
      transition: transform 0.16s ease-in;
    }
    .e-paper-in {
      animation: e-paper 0.16s ease-in;
    }
    @keyframes e-paper {
      from {
        transform: var(--e-paper-from);
      }
    }
    rect {
      fill: #fffdf9;
      stroke: var(--jh-ink);
      stroke-width: 3;
    }
    text {
      fill: var(--jh-ink);
      font-family: var(--font-display);
      font-weight: 800;
    }
    @media (prefers-reduced-motion: reduce) {
      .e-paper {
        transition: none;
      }
      .e-paper-in {
        animation: none;
      }
    }
  `,
})
export class LessonPapers {
  readonly papers = input.required<readonly Paper[]>();
  protected readonly fontFor = fontFor;
  protected readonly step = computed(() => Math.min(STEP, TALLEST / this.papers().length));
}
