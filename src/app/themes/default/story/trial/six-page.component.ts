import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import type { Job, Slot } from './six.deal';
import type { Sky, Star } from './six.stars';
import type { PageDesk } from './six.works';

/** The list before anybody sorts it: the same three that come first once it is sorted. */
const MESSY = ['Benítez', 'Acosta', 'Álvarez'];

/**
 * "Tu página", the one being built in "Seis cajas": every box fills one of its holes. It is a
 * little travel agency, and at the end its button works.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-six-page',
  template: `
    <div class="pg" [class.pp-iced]="iced()">
      <p class="top"><i></i><i></i><i></i><b>tu página</b></p>
      <div class="body" [class.has-two]="photos().length > 1">
        <div
          #sky
          class="sky"
          data-slot="stars"
          [class.hole]="has('stars')"
          [class.is-called]="called() === 'stars'"
          [class.is-filled]="filled().has('stars')"
        >
          <span #stars class="stars" aria-hidden="true"></span>
          <b #title class="title">Viajes</b>
        </div>
        @for (slot of photos(); track slot) {
          <div
            class="hole photo"
            [attr.data-slot]="slot"
            [class.is-called]="called() === slot"
            [class.is-filled]="filled().has(slot)"
          >
            <svg class="ghost" viewBox="0 0 80 50" aria-hidden="true">
              <path d="M8 42L28 20L42 34L52 25L72 42M60 14a4 4 0 1 0 .1 0" />
            </svg>
            <span class="sheet"></span>
          </div>
        }
        @if (has('list')) {
          <ol
            class="hole list"
            data-slot="list"
            [class.is-called]="called() === 'list'"
            [class.is-filled]="filled().has('list')"
          >
            @for (name of names(); track $index) {
              <li>
                <b>{{ filled().has('list') ? $index + 1 : '?' }}</b>
                {{ name }}
              </li>
            }
          </ol>
        }
        @if (has('total')) {
          <p
            class="hole total"
            data-slot="total"
            [class.is-called]="called() === 'total'"
            [class.is-filled]="filled().has('total')"
          >
            {{ sum() }} = <b>{{ total() ?? '?' }}</b>
          </p>
        }
        <div
          class="hole act"
          data-slot="button"
          [class.is-called]="called() === 'button'"
          [class.is-filled]="filled().has('button')"
        >
          <button
            #go
            type="button"
            class="go"
            [class.is-painted]="filled().has('button')"
            [class.is-ready]="ready()"
            (click)="pressed.emit()"
          >
            ¡Viajar!
          </button>
        </div>
      </div>
      <!-- Each flight is another plane: the button can be pressed again. -->
      @for (flight of flights() ? [flights()] : []; track flight) {
        <svg class="plane" viewBox="-30 -20 60 40" aria-hidden="true">
          <path class="trail" d="M-30 6H-110M-26 -2H-84" />
          <path
            d="M-24 -8L-16 2H-2L-12 16H-4L10 2H20Q28 0 28 -4Q28 -8 20 -8H8L-2 -18H-8L-4 -8H-16L-20 -14H-26Z"
          />
        </svg>
      }
    </div>
  `,
  styleUrl: './six-page.component.scss',
})
export class SixPageComponent implements PageDesk {
  readonly jobs = input.required<readonly Job[]>();
  readonly filled = input.required<ReadonlySet<Slot>>();
  /** The hole that the box that hangs would fill. */
  readonly called = input<Slot | null>(null);
  readonly total = input<number | null>(null);
  readonly first = input<readonly string[]>([]);
  readonly iced = input(false);
  /** Everything is in its place: the button can be pressed. */
  readonly ready = input(false);
  /** How many times the plane went by. */
  readonly flights = input(0);
  readonly pressed = output();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly skyEl = viewChild.required<ElementRef<HTMLElement>>('sky');
  private readonly titleEl = viewChild.required<ElementRef<HTMLElement>>('title');
  private readonly starsEl = viewChild.required<ElementRef<HTMLElement>>('stars');
  private readonly goEl = viewChild.required<ElementRef<HTMLElement>>('go');

  private readonly slots = computed(() => new Set(this.jobs().map((job) => job.slot)));
  protected readonly photos = computed(() =>
    (['photo', 'photo2'] as const).filter((slot) => this.slots().has(slot)),
  );
  protected readonly names = computed(() => (this.first().length ? this.first() : MESSY));
  protected readonly sum = computed(
    () =>
      this.jobs()
        .find((job) => job.kind === 'sum')
        ?.numbers.join(' + ') ?? '',
  );

  constructor() {
    // Another round, another page: what the others painted on this one goes.
    effect(() => {
      this.jobs();
      for (const layer of this.host.querySelectorAll('.stars, .sheet')) layer.replaceChildren();
    });
  }

  protected has(slot: Slot): boolean {
    return this.slots().has(slot);
  }

  // ── What it lends to whoever works on it ──
  newPhoto(slot: Slot, { width, height }: { width: number; height: number }): HTMLCanvasElement {
    const sheet = this.host.querySelector(`[data-slot='${slot}'] .sheet`);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    // The one that was there stays below until the new one covers it.
    while ((sheet?.childElementCount ?? 0) > 1) sheet?.firstElementChild?.remove();
    sheet?.append(canvas);
    return canvas;
  }

  sky(): Sky {
    const sky = this.skyEl().nativeElement.getBoundingClientRect();
    const title = this.titleEl().nativeElement.getBoundingClientRect();
    return {
      w: sky.width,
      h: sky.height,
      title: {
        x: title.left - sky.left,
        y: title.top - sky.top,
        w: title.width,
        h: title.height,
      },
    };
  }

  addStars(stars: readonly Star[]): void {
    const { w, h } = this.sky();
    const layer = this.starsEl().nativeElement;
    layer.append(
      ...stars.map(({ x, y }, i) => {
        const star = document.createElement('i');
        star.style.left = `${((x / w) * 100).toFixed(2)}%`;
        star.style.top = `${((y / h) * 100).toFixed(2)}%`;
        star.className = `s${(layer.childElementCount + i) % 3}`;
        return star;
      }),
    );
  }

  /** Where a hole is on the screen. */
  rectOf(slot: Slot): DOMRect {
    const hole = this.host.querySelector(`[data-slot='${slot}']`) ?? this.host;
    return hole.getBoundingClientRect();
  }

  rect(): DOMRect {
    return this.host.getBoundingClientRect();
  }

  focusButton(): void {
    this.goEl().nativeElement.focus({ preventScroll: true });
  }
}
