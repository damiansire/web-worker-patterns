import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChildren,
} from '@angular/core';
import { Rect, spreadOut, ThingId, THINGS } from './story.signs';

/** A place on a thing, as a fraction of its width and height. Over 1 or under 0, it is outside. */
type Place = readonly [x: number, y: number];
/**
 * Where each thing is drawn (the first one in sight), where its sign would like to be, and where
 * the string that ties them is held.
 */
const DRAWN: Readonly<Record<ThingId, { is: string; sign: Place; knot: Place }>> = {
  main: { is: '.jh-main-body', sign: [0.5, 1.02], knot: [0.5, 0.86] },
  thread: { is: '.in-yarn-ball', sign: [0.5, -0.7], knot: [0.5, 0.25] },
  code: { is: '.in-paper', sign: [0.66, -0.02], knot: [0.66, 0.05] },
  tray: { is: '.jh-tray-front', sign: [1.44, 0.3], knot: [0.96, 0.3] },
  turn: {
    is: '.in-floor .in-yarn-ball, .in-back .in-yarn-ball',
    sign: [0.3, 1.7],
    knot: [0.5, 0.5],
  },
  door: { is: '.jh-door-hole', sign: [0.5, 0.74], knot: [0.5, 0.5] },
  box: { is: '.jh-block-box', sign: [1.45, 0.4], knot: [0.9, 0.4] },
  rope: { is: '.hm-grip', sign: [0.5, -0.65], knot: [0.5, 0.3] },
  page: { is: '.hm-page, .lv-page', sign: [0.74, 1], knot: [0.74, 0.96] },
};

/**
 * What the "?" of a room opens: a sign tied to each thing in sight. Main tells about the one that
 * is touched in his own bubble, so nothing covers what is being explained. Touching anywhere else
 * closes it. It goes inside the screen it explains, over all of it; that screen goes quiet.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-story-signs',
  host: { '(click)': 'closed.emit()' },
  template: `
    <svg aria-hidden="true">
      @for (id of shown(); track id) {
        <g #string>
          <path />
          <circle r="4.5" />
        </g>
      }
    </svg>
    <div role="group" aria-label="Qué es cada cosa">
      @for (id of shown(); track id; let i = $index) {
        <button
          #sign
          type="button"
          class="sign"
          [class.is-new]="fresh() === id"
          [attr.aria-pressed]="told() === id"
          [style.--i]="i"
          (click)="ask(id, $event)"
        >
          {{ signOf(id) }}
        </button>
      }
    </div>
  `,
  styleUrl: './story-signs.component.scss',
})
export class StorySigns {
  readonly things = input.required<readonly ThingId[]>();
  /** The one main is telling about, and the one that wasn't here before. */
  readonly told = input<ThingId | null>(null);
  readonly fresh = input<ThingId | null>(null);
  /** Selectors: what the signs can't cover, and what is better seen. */
  readonly clear = input.required<string>();
  readonly rather = input.required<string>();
  /** Opened with the keyboard: the first sign takes the focus. */
  readonly keys = input(false);
  readonly asked = output<ThingId>();
  readonly closed = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly signs = viewChildren<ElementRef<HTMLElement>>('sign');
  private readonly strings = viewChildren<ElementRef<SVGGElement>>('string');
  /** What is in sight right now. */
  protected readonly shown = signal<readonly ThingId[]>([]);

  constructor() {
    const injector = inject(Injector);
    const resized = new ResizeObserver(() => this.place());
    inject(DestroyRef).onDestroy(() => resized.disconnect());
    // First, which things are in sight. With their signs already there, where each one goes.
    afterNextRender(() => {
      this.shown.set(this.things().filter((id) => this.seen(DRAWN[id].is).length));
      afterNextRender(() => this.laid(resized), { injector });
    });
  }

  private laid(resized: ResizeObserver): void {
    this.place();
    resized.observe(this.host);
    if (this.keys()) this.signs()[0]?.nativeElement.focus({ preventScroll: true });
  }

  /** The touch ends here: anywhere else it closes the signs. */
  protected ask(id: ThingId, event: Event): void {
    event.stopPropagation();
    this.asked.emit(id);
  }

  protected signOf(id: ThingId): string {
    return THINGS[id].sign;
  }

  private seen(selector: string): Element[] {
    const drawn = Array.from(document.querySelectorAll(selector));
    const all = { opacityProperty: true, visibilityProperty: true };
    return drawn.filter((thing) => thing.checkVisibility(all));
  }

  private place(): void {
    const { left: x0, top: y0 } = this.host.getBoundingClientRect();
    const rectOf = (el: Element): Rect => {
      const { left, top, right, bottom } = el.getBoundingClientRect();
      return { left: left - x0, top: top - y0, right: right - x0, bottom: bottom - y0 };
    };
    const at = (id: ThingId, [x, y]: Place) => {
      const { left, top, right, bottom } = rectOf(this.seen(DRAWN[id].is)[0] ?? this.host);
      return { x: left + (right - left) * x, y: top + (bottom - top) * y };
    };
    const shown = this.shown();
    const signs = this.signs().map(({ nativeElement }) => nativeElement);
    const wanted = shown.map((id, i) => ({
      ...at(id, DRAWN[id].sign),
      w: signs[i].offsetWidth,
      h: signs[i].offsetHeight,
    }));
    const clear = this.seen(this.clear()).map(rectOf);
    const rather = this.seen(this.rather()).map(rectOf);
    spreadOut(wanted, rectOf(this.host), clear, rather).forEach(({ x, y, w, h }, i) => {
      signs[i].style.translate = `${(x - w / 2).toFixed(1)}px ${(y - h / 2).toFixed(1)}px`;
      const knot = at(shown[i], DRAWN[shown[i]].knot);
      const [line, dot] = this.strings()[i].nativeElement.children;
      line.setAttribute('d', `M${knot.x} ${knot.y}L${x} ${y}`);
      dot.setAttribute('cx', String(knot.x));
      dot.setAttribute('cy', String(knot.y));
    });
  }
}
