import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

/** First everybody jumps. It comes down with them, so the whole room lands at once. */
const COMES_MS = 380;
const FALLS_MS = 250;
const TILT = 'rotate(-5deg)';

/**
 * What is left of a level in a few words, on a stamp like the one of "Conocé a main". It falls when
 * the level is won, and whoever comes back finds it there.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-level-seal',
  host: { role: 'img', '[attr.aria-label]': "'Sello: ' + words().join(' ')" },
  template: `
    <div #stamp class="stamp">
      <p>
        @for (half of words(); track $index) {
          <span>{{ half }}</span>
        }
      </p>
      <svg viewBox="-26 -26 52 52" aria-hidden="true">
        <circle r="23" />
        <path d="M-10.500 0.500L-3.500 8.500L11 -8.500" />
      </svg>
    </div>
  `,
  styleUrl: './level-seal.component.scss',
})
export class LevelSeal {
  /** In two halves, one under the other. */
  readonly words = input.required<readonly [string, string]>();
  /** It has just been won: it falls. If not, it is there already. */
  readonly falls = input(false);
  /** The level stopped: it stays in the air, and goes on from there. */
  readonly paused = input(false);
  /** It hit the room. */
  readonly landed = output<void>();

  private readonly stamp = viewChild.required<ElementRef<HTMLElement>>('stamp');
  private readonly destroyRef = inject(DestroyRef);
  private readonly falling = signal<Animation | null>(null);

  constructor() {
    afterNextRender(() => {
      if (this.falls()) void this.fall();
    });
    effect(() => {
      const falling = this.falling();
      if (this.paused()) falling?.pause();
      else if (falling?.playState === 'paused') falling.play();
    });
  }

  /** Only what the browser can move by itself: main has a jump to draw meanwhile. */
  private async fall(): Promise<void> {
    const stamp = this.stamp().nativeElement;
    const falling = stamp.animate(
      [
        { opacity: 0, transform: `translateY(-120%) scale(2.6) rotate(-24deg)` },
        { opacity: 1, offset: 0.4 },
        { opacity: 1, transform: TILT },
      ],
      {
        delay: COMES_MS,
        duration: FALLS_MS,
        easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)',
        fill: 'both',
      },
    );
    this.destroyRef.onDestroy(() => falling.cancel());
    this.falling.set(falling);
    try {
      await falling.finished;
    } catch {
      return; // the level was left
    }
    this.falling.set(null);
    this.landed.emit();
    falling.cancel();
    stamp.animate(
      [
        { transform: `${TILT} scale(1.08, 0.86)` },
        { transform: `${TILT} scale(0.96, 1.07)`, offset: 0.35 },
        { transform: `${TILT} scale(1.02, 0.98)`, offset: 0.65 },
        { transform: TILT },
      ],
      { duration: 420, easing: 'ease-out' },
    );
  }
}
