import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const TURN = 2 * Math.PI;
const spot = (turn: number, r: number) => `${60 + r * Math.sin(turn)} ${60 - r * Math.cos(turn)}`;
const TICKS = Array.from({ length: 12 }, (_, i) => (i / 12) * TURN)
  .map((turn) => `M${spot(turn, 46)}L${spot(turn, 52)}`)
  .join('');

/** How long main has been waiting without news: one turn of the hand is all he has. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-patience-clock',
  template: `
    <svg
      viewBox="0 0 120 120"
      role="img"
      [attr.aria-label]="'Main espera sin noticias hace ' + time()"
      [class.is-over]="ms() >= of()"
    >
      <circle class="w-face" cx="60" cy="60" r="56" />
      <path class="w-pie" [attr.d]="pie()" />
      <path class="w-ticks" [attr.d]="TICKS" />
      <path class="w-hand" d="M60 64V18" [style.transform]="'rotate(' + turn() + 'rad)'" />
      <circle class="w-pin" cx="60" cy="60" r="4.5" />
      <rect class="w-window" x="34" y="74" width="52" height="21" />
      <text x="60" y="90" text-anchor="middle">{{ time() }}</text>
    </svg>
  `,
  styles: `
    :host,
    svg {
      display: block;
    }
    svg {
      width: 100%;
      overflow: visible;
      stroke: var(--ink);
      stroke-linecap: round;
    }
    .w-face {
      fill: #fffdf9;
      stroke-width: 2.6;
    }
    .w-pie {
      fill: color-mix(in srgb, var(--pp-peach-2), #fff 62%);
      stroke: none;
    }
    .is-over .w-pie {
      fill: var(--pp-peach-2);
    }
    .w-ticks {
      stroke-width: 2.4;
    }
    .w-hand {
      stroke-width: 5;
      transform-origin: 60px 60px;
    }
    .w-window {
      fill: #fffdf9;
      stroke-width: 2;
    }
    text {
      stroke: none;
      fill: var(--ink);
      font: 700 14px var(--font-mono);
    }
  `,
})
export class PatienceClock {
  readonly ms = input.required<number>();
  /** What a whole turn takes, in ms. */
  readonly of = input.required<number>();

  protected readonly TICKS = TICKS;
  protected readonly turn = computed(() => (this.ms() / this.of()) * TURN);
  /** Always with its decimal: it would dance if it came and went. */
  protected readonly time = computed(
    () => `${(this.ms() / 1000).toFixed(1).replace('.', ',')}\xa0s`,
  );
  protected readonly pie = computed(() => {
    // A whole turn would end where it starts, and an arc like that is not drawn.
    const turn = Math.min(this.turn(), TURN - 1e-4);
    return `M60 60V6A54 54 0 ${turn > Math.PI ? 1 : 0} 1 ${spot(turn, 54)}Z`;
  });
}
