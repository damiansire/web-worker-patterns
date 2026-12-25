import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import type { PageView, Part } from './minute.desk';
import { totalText } from './minute.words';

/** Somebody touched the page: which part, and where. */
export interface PageTouch {
  part: Part | null;
  event: MouseEvent;
}

const PARTS: Readonly<Record<Part, string>> = {
  heart: '.min-heart',
  field: '.min-field',
  count: '.min-count',
};

/**
 * "Tu página", in "Un minuto". It shows what was already done, and nothing else: whatever is
 * touched here only comes out as an event. Its styles are in `minute-page.component.scss`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  selector: 'default-minute-page',
  template: `
    <p class="min-bar"><i></i><i></i><i></i>tu página</p>
    <div class="min-content">
      <div class="min-row">
        <button type="button" class="min-heart" [attr.aria-label]="'Corazón. Van ' + view().likes">
          <svg viewBox="-22 -24 44 40" aria-hidden="true">
            <path
              d="M0 12C-17 -1 -20 -10 -15 -17C-11 -22 -3 -21 0 -14C3 -21 11 -22 15 -17C20 -10 17 -1 0 12Z"
            />
          </svg>
          <b>{{ view().likes }}</b>
        </button>
        <p class="min-field">
          <span class="min-typed">{{ view().typed }}</span
          ><i></i>
        </p>
      </div>
      <div class="min-row">
        <button type="button" class="min-count" [class.is-asked]="view().asked">
          contar primos
        </button>
        <output class="min-total">{{ total() }}</output>
      </div>
    </div>
  `,
  styleUrl: './minute-page.component.scss',
})
export class MinutePageComponent {
  readonly view = input.required<PageView>();
  readonly touched = output<PageTouch>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly total = computed(() => {
    const { asked, total } = this.view();
    if (asked) return '…';
    return total === null ? '' : totalText(total);
  });

  constructor() {
    afterNextRender(() => {
      this.host.addEventListener('click', (event) => {
        const { target } = event;
        const part = (Object.keys(PARTS) as Part[]).find((name) =>
          (target as Element).closest(PARTS[name]),
        );
        this.touched.emit({ part: part ?? null, event });
      });
    });
  }

  rectOf(part: Part | null): DOMRect {
    const thing = part === 'heart' ? '.min-heart svg' : part && PARTS[part];
    const inside = thing && this.host.querySelector(thing);
    return (inside || this.host).getBoundingClientRect();
  }

  /** Something was just done there. */
  pop(part: Part): void {
    const thing =
      part === 'heart' ? '.min-heart svg' : part === 'field' ? PARTS.field : '.min-total';
    const big = part === 'field' ? '1.04' : '1.35';
    this.host.querySelector(thing)?.animate([{ scale: big }, { scale: '1' }], {
      duration: 320,
      easing: 'cubic-bezier(0.3, 1.6, 0.6, 1)',
    });
  }
}
