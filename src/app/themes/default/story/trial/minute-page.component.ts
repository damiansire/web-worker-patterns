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
import { PHOTO_NAMES, printsOf } from '../photo/photo.print';
import { lastTyped, PageView, Part, PHOTOS } from './minute.desk';

/** Somebody touched the page: which part, and where. */
export interface PageTouch {
  part: Part | null;
  event: MouseEvent;
}

const PARTS: Readonly<Record<Part, string>> = {
  heart: '.min-heart',
  field: '.min-field',
  photo: '.min-photo.is-next',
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
          <span class="min-typed">{{ typed() }}</span
          ><i></i>
        </p>
      </div>
      <div class="min-photos">
        @for (photo of photos(); track photo.picture; let n = $index) {
          <figure
            class="min-photo"
            [class.is-fixed]="n < view().fixed"
            [class.is-next]="n === view().fixed"
          >
            <img [src]="photo.src" [alt]="photo.name" />
            @if (n === view().fixed && (offers() || view().asked)) {
              <button type="button" class="min-fix" [class.is-asked]="view().asked">
                {{ view().asked ? '…' : 'arreglar' }}
              </button>
            }
          </figure>
        }
      </div>
    </div>
  `,
  styleUrl: './minute-page.component.scss',
})
export class MinutePageComponent {
  readonly view = input.required<PageView>();
  /** Somebody can take the next photo now. */
  readonly offers = input(false);
  readonly touched = output<PageTouch>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly typed = computed(() => lastTyped(this.view().typed));
  protected readonly photos = computed(() => {
    const { fixed } = this.view();
    return PHOTOS.map((picture, n) => {
      const print = printsOf(picture);
      const old = n >= fixed;
      return {
        picture,
        src: old ? print.old : print.fixed,
        name: `Foto ${old ? 'vieja' : 'arreglada'}: ${PHOTO_NAMES[picture]}`,
      };
    });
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
    const { host } = this;
    const [thing, big] =
      part === 'photo'
        ? [[...host.querySelectorAll('.min-photo.is-fixed')].at(-1), '1.16']
        : part === 'heart'
          ? [host.querySelector('.min-heart svg'), '1.35']
          : [host.querySelector(PARTS.field), '1.04'];
    thing?.animate([{ scale: big }, { scale: '1' }], {
      duration: 320,
      easing: 'cubic-bezier(0.3, 1.6, 0.6, 1)',
    });
  }
}
