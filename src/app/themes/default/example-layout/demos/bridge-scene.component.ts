import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { BRIDGE, furtherOn, nearest, Point, WAY, wayLength } from '../../../../core/domain/bridge';
import { BridgeScene } from '../../../../core/services/offscreen-canvas-demo.service';
import { HAND } from '../../primitives/hand.art';
import { DECK, DECK_SIDE, PLANKS, POSTS, walkerLook } from '../bridge.art';

/** How far each arrow of the keyboard sends him, in the units of the drawing. */
const STEP = 60;
/** What each key adds to where he is. */
const KEYS: Record<string, number> = {
  ArrowRight: STEP,
  ArrowUp: STEP,
  ArrowLeft: -STEP,
  ArrowDown: -STEP,
  Home: -Infinity,
  End: Infinity,
};
/** Where the hand of the hint taps: far from him, whichever side he is on. */
const NEAR_LEFT: Point = { x: 164, y: 214 };
const NEAR_RIGHT: Point = { x: 376, y: 112 };

/**
 * The bridge of lesson 14. The page draws the river, the bridge and the mark of where he is sent;
 * over it goes the canvas where the worker paints itself. It listens to the finger, like
 * everything on a page: with main busy, nobody does. With the keyboard it is a slider.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-bridge-scene',
  host: {
    class: 'jh',
    role: 'slider',
    tabindex: '0',
    'aria-label': 'El worker, en un puente que dobla dos veces',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    '[attr.aria-valuenow]': 'along()',
    '(keydown)': 'step($event)',
    '(pointerdown)': 'press($event)',
    '(pointermove)': 'drag($event)',
    '(pointerup)': 'pressed = null',
    '(pointercancel)': 'pressed = null',
  },
  template: `
    <svg [attr.viewBox]="'0 0 ' + size.width + ' ' + size.height" aria-hidden="true">
      <rect class="o-water" width="560" height="300" />
      <path
        class="o-wave"
        d="M128 40q9 -7 18 0t18 0M352 34q9 -7 18 0t18 0M330 206q9 -7 18 0t18 0M392 262q9 -7 18 0t18 0M150 140q9 -7 18 0t18 0M300 276q9 -7 18 0t18 0"
      />
      <path class="o-shade" [attr.d]="deck" transform="translate(0 30)" />
      <path
        class="o-land"
        d="M-6 -6H96C108 30 90 70 102 112S112 180 104 214S96 270 108 306H-6ZM566 -6H466C454 30 470 60 460 112S448 190 462 230S470 280 456 306H566Z"
      />
      <path
        class="o-grass"
        d="M22 60q3 -9 0 -14M27 60q5 -6 9 -9M18 60q-4 -6 -8 -8M58 116q3 -9 0 -14M63 116q5 -6 9 -9M520 196q3 -9 0 -14M525 196q5 -6 9 -9M516 196q-4 -6 -8 -8M490 262q3 -9 0 -14M495 262q5 -6 9 -9"
      />
      <path class="o-post" [attr.d]="posts" />
      <path class="o-side" [attr.d]="side" />
      <path class="o-deck" [attr.d]="deck" />
      <path class="o-plank" [attr.d]="planks" />
      @if (goal(); as at) {
        <g class="o-goal" [attr.transform]="'translate(' + at.x + ' ' + at.y + ')'">
          <ellipse rx="21" ry="12" />
          <ellipse class="o-goal-dot" rx="5" ry="3" />
        </g>
      } @else if (hint()) {
        <g class="o-hint" [attr.transform]="'translate(' + tap().x + ' ' + tap().y + ')'">
          <ellipse class="o-tap" rx="21" ry="12" />
          <path class="o-hand" [attr.d]="hand" />
        </g>
      }
    </svg>
    <canvas #canvas [attr.width]="size.width * 2" [attr.height]="size.height * 2"></canvas>
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      border-radius: 14px;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      -webkit-tap-highlight-color: transparent;
      cursor: pointer;
    }
    svg {
      display: block;
      width: 100%;
      border: var(--e-line, 2px) solid var(--ink);
      border-radius: inherit;
      stroke-linejoin: round;
      stroke-linecap: round;
    }
    canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      /* Over the ice: whoever paints it is not busy. */
      z-index: 6;
    }
    .o-water {
      fill: var(--pp-sky);
    }
    .o-wave,
    .o-grass,
    .o-plank {
      fill: none;
      stroke: var(--ink);
      stroke-width: 2;
      stroke-opacity: 0.35;
    }
    .o-plank {
      stroke-opacity: 0.4;
    }
    .o-shade {
      fill: var(--ink);
      opacity: 0.1;
    }
    :is(.o-land, .o-post, .o-side, .o-deck) {
      stroke: var(--ink);
      stroke-width: 2.6;
    }
    .o-land {
      fill: var(--pp-green-tile);
    }
    .o-deck {
      fill: var(--pp-sand);
    }
    :is(.o-post, .o-side) {
      fill: color-mix(in srgb, var(--pp-sand), var(--ink) 24%);
    }
    .o-goal ellipse {
      fill: none;
      stroke: var(--pp-rust);
      stroke-width: 3;
    }
    .o-goal .o-goal-dot {
      fill: var(--pp-rust);
      stroke: none;
    }
    /* A few taps to be seen, and then it waits there. */
    .o-tap {
      fill: none;
      stroke: var(--pp-rust);
      stroke-width: 3;
      animation: o-tap 1.6s ease-out 0.4s 4 backwards;
    }
    .o-hand {
      fill: #fffdf8;
      stroke: var(--ink);
      stroke-width: 3;
      animation: o-hand 1.6s ease-in-out 0.4s 4 backwards;
    }
    @keyframes o-tap {
      0%,
      38% {
        opacity: 0;
        transform: scale(0.3);
      }
      45% {
        opacity: 1;
      }
      80%,
      100% {
        opacity: 1;
        transform: none;
      }
    }
    @keyframes o-hand {
      0%,
      80% {
        transform: translate(7px, 13px);
      }
      34%,
      50% {
        transform: none;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .o-tap,
      .o-hand {
        animation: none;
      }
    }
  `,
})
export class BridgeSceneComponent {
  /** Where main is sending him. */
  readonly goal = input<Point | null>(null);
  /** Where he is, or where he will be. */
  readonly place = input<Point>(WAY[0]);
  /** Nobody knows yet that the bridge can be touched: a hand shows it. */
  readonly hint = input(false);
  /** Where the finger is, in the units of the drawing, and since when, in the time of all threads. */
  readonly finger = output<{ at: Point; since: number }>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  protected readonly size = BRIDGE;
  protected readonly deck = DECK;
  protected readonly side = DECK_SIDE;
  protected readonly planks = PLANKS;
  protected readonly posts = POSTS;
  protected readonly hand = HAND;
  protected readonly along = computed(() =>
    Math.round((nearest(WAY, this.place()).along / wayLength(WAY)) * 100),
  );
  protected readonly tap = computed(() => (this.along() < 50 ? NEAR_RIGHT : NEAR_LEFT));
  protected pressed: number | null = null;
  private since = 0;

  /** What the worker gets: its canvas, and how it looks. */
  scene(): BridgeScene {
    return { canvas: this.canvas().nativeElement, look: walkerLook(this.host) };
  }

  protected press(event: PointerEvent): void {
    if (event.button !== 0) return;
    this.pressed = event.pointerId;
    this.since = timeOf(event);
    this.host.setPointerCapture(event.pointerId);
    this.tell(event);
  }

  protected drag(event: PointerEvent): void {
    if (event.pointerId === this.pressed) this.tell(event);
  }

  protected step(event: KeyboardEvent): void {
    const by = KEYS[event.key];
    if (!by) return;
    event.preventDefault();
    this.finger.emit({ at: furtherOn(WAY, this.place(), by), since: timeOf(event) });
  }

  private tell({ clientX, clientY }: PointerEvent): void {
    const box = this.host.getBoundingClientRect();
    const at = {
      x: ((clientX - box.x) / box.width) * BRIDGE.width,
      y: ((clientY - box.y) / box.height) * BRIDGE.height,
    };
    this.finger.emit({ at, since: this.since });
  }
}

/** When it happened, and not when main got to it. */
const timeOf = (event: Event) => performance.timeOrigin + event.timeStamp;
