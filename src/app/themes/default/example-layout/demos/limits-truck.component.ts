import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Pile } from '../../../../core/domain/box-round';
import { formatTime } from '../../../../core/utils/format-time';

/** The hold, in units of the drawing: a pile of four, and as many of them as it takes. */
const HOLD = { x: 13, y: 15, width: 150, height: 72 };
const TALL = 4;

/**
 * A truck of main with its boxes (lesson 09), on a road that measures the time it takes to unload
 * it. A box leaves when it is done, not when somebody takes it: with more workers than places all
 * of them are taken at once, and that is not going faster.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-limits-truck',
  host: { role: 'img', '[attr.aria-label]': 'summary()' },
  template: `
    <svg viewBox="0 0 260 128" aria-hidden="true">
      <rect class="k-road" x="1" y="112" width="258" height="15" rx="4" />
      @if (road(); as width) {
        <rect class="k-time" x="1" y="112" height="15" rx="4" [attr.width]="width" />
      }
      <g class="k-body" [style.--load]="load()">
        <path class="k-in" d="M8 8H176V90H8Z" />
        @for (box of boxes(); track box.id) {
          <g class="k-box" [class.is-held]="box.held" [class.is-out]="box.out">
            <rect
              [attr.x]="box.x"
              [attr.y]="box.y"
              [attr.width]="size().width"
              [attr.height]="size().height"
              rx="2"
            />
            <path [attr.d]="box.tape" />
          </g>
        }
        <path class="k-curtain" d="M165 8C160 28 168 44 163 62C160 74 165 82 164 90H178V8Z" />
        <path class="k-fold" d="M171 12C167 34 174 54 170 86" />
        <path class="k-frame" d="M4 3H184V11H4ZM4 88H190V97H4ZM4 3H10V97H4Z" />
        <path
          class="k-cab"
          d="M186 97V32Q186 24 194 24H220Q229 24 233 32L243 55Q255 58 255 70V97Z"
        />
        <path class="k-glass" d="M205 33H219Q224 33 226 38L233 55H205Z" />
        <path class="k-line" d="M198 25V96M205 64H212" />
        <path class="k-crown" d="M214 84L211 71L218 77L224 68L230 77L237 71L234 84Z" />
        <circle class="k-lamp" cx="250" cy="76" r="4" />
        <rect class="k-frame" x="240" y="90" width="18" height="8" rx="3" />
      </g>
      @for (x of [38, 66, 218]; track x) {
        <circle class="k-wheel" [attr.cx]="x" cy="100" r="12" />
        <circle class="k-hub" [attr.cx]="x" cy="100" r="4.5" />
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      overflow: visible;
      stroke: var(--ink);
      stroke-width: 2.4;
      stroke-linejoin: round;
      stroke-linecap: round;
    }
    .k-road {
      fill: #fffdf9;
      stroke: var(--pp-ink-2);
      stroke-width: 1.6;
    }
    .k-time {
      fill: var(--pp-violet-2);
      stroke: var(--pp-ink-2);
      stroke-width: 1.6;
    }
    /* Loaded it is lower on its wheels, and it comes up as they empty it. */
    .k-body {
      transform: translateY(calc(var(--load) * 4px));
      transition: transform 0.3s cubic-bezier(0.3, 1.8, 0.5, 1);
    }
    .k-in {
      fill: color-mix(in srgb, var(--pp-sand), var(--ink) 30%);
      stroke: none;
    }
    .k-frame,
    .k-cab,
    .k-curtain {
      fill: var(--pp-peach);
    }
    .k-frame {
      fill: var(--pp-peach-2);
    }
    .k-fold,
    .k-line {
      fill: none;
      stroke-width: 1.8;
    }
    .k-glass {
      fill: var(--pp-sky);
    }
    .k-crown {
      fill: var(--pp-gold);
      stroke-width: 1.8;
    }
    .k-lamp {
      fill: #fde3a7;
      stroke-width: 1.8;
    }
    .k-wheel {
      fill: var(--pp-ink-2);
    }
    .k-hub {
      fill: var(--pp-sand);
      stroke: none;
    }
    .k-box {
      stroke-width: 1.5;
      transform-box: fill-box;
      transform-origin: center;

      rect {
        fill: var(--pp-sand);
      }
      path {
        fill: color-mix(in srgb, var(--pp-sand), var(--ink) 22%);
        stroke: none;
      }
    }
    .k-box.is-held {
      animation: k-held 0.15s ease-in-out infinite alternate;

      rect {
        fill: var(--pp-violet-2);
      }
    }
    @keyframes k-held {
      from {
        transform: rotate(-5deg);
      }
      to {
        transform: rotate(5deg);
      }
    }
    /* Out through the back. */
    .k-box.is-out {
      transform: translateX(-22px);
      opacity: 0;
      transition:
        transform 0.16s ease-in,
        opacity 0.16s ease-in;
    }
    @media (prefers-reduced-motion: reduce) {
      .k-body,
      .k-box.is-out {
        transition: none;
      }
      .k-box.is-held {
        animation: none;
      }
    }
  `,
})
export class LimitsTruck {
  readonly pile = input.required<Pile>();
  /** How long it took, or is taking. */
  readonly ms = input.required<number | null>();
  /** What the whole road measures, in ms: the same for every truck. */
  readonly full = input.required<number>();

  private readonly columns = computed(() => Math.ceil(this.pile().length / TALL));
  protected readonly size = computed(() => ({
    width: HOLD.width / this.columns() - 1.6,
    height: HOLD.height / TALL - 1.6,
  }));
  /** The first ones to go are at the back, on top. */
  protected readonly boxes = computed(() => {
    const { width, height } = this.size();
    return this.pile().map(({ id, worker, to }, i) => {
      const x = HOLD.x + Math.floor(i / TALL) * (width + 1.6);
      const y = HOLD.y + (i % TALL) * (height + 1.6);
      const tape = `M${x + width * 0.36} ${y}h${width * 0.28}v${height * 0.42}h${-width * 0.28}z`;
      return { id, x, y, tape, held: worker !== null && to === null, out: to !== null };
    });
  });
  /** From 1, full, to 0. */
  protected readonly load = computed(() => {
    const boxes = this.boxes();
    return boxes.filter(({ out }) => !out).length / boxes.length;
  });
  protected readonly road = computed(() => ((this.ms() ?? 0) / this.full()) * 258);
  protected readonly summary = computed(() => {
    const boxes = this.boxes();
    const left = boxes.filter(({ out }) => !out).length;
    const ms = this.ms();
    return left || ms === null
      ? `Un camión con ${left} cajas`
      : `Un camión vacío. Descargar ${boxes.length} cajas llevó ${formatTime(ms)}`;
  });
}
