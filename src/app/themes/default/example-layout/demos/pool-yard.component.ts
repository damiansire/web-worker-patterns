import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  output,
  viewChildren,
} from '@angular/core';
import { Box, openBox, Pile, stackOf } from '../../../../core/domain/box-round';
import { LessonCarton } from '../lesson-carton.directive';
import { hatOf } from '../lesson-cast.component';
import { placesOf } from './pool-yard.logic';

/**
 * The boxes of lesson 10: the line, and what each worker got. There is a single drawing of each
 * box, which goes from one place to the other, and where that is depends on how wide the card is:
 * wide, the heap of each worker is right under it; narrow, the line goes above.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-pool-yard',
  imports: [LessonCarton],
  template: `
    <span class="y-line" aria-hidden="true">la fila</span>
    @for (n of team(); track n) {
      <button
        #bay
        type="button"
        class="y-bay"
        [style.--n]="n"
        [attr.data-hat]="hatOf(n)"
        [attr.aria-disabled]="!canGive() || null"
        [attr.aria-label]="nameOf(n)"
        (click)="touch(n)"
      >
        <b>{{ n }}</b>
      </button>
    }
    @for (place of places(); track place.box.id) {
      <span
        class="y-box"
        [class.is-given]="place.box.worker"
        [class.is-next]="canGive() && !place.box.worker && !place.turn"
        [class.is-held]="isHeld(place.box)"
        [attr.data-hat]="hatOf(place.box.worker)"
        [style.--n]="place.box.worker"
        [style.--turn]="place.turn"
        [style.--side]="place.side"
        [style.--up]="place.up"
        [style.z-index]="place.layer"
      >
        <svg
          eCarton
          [open]="seen() || place.box.from !== null"
          [heavy]="place.box.weight > 1"
          [done]="place.box.to !== null"
        ></svg>
      </span>
    }
  `,
  styles: `
    @use '../small' as *;

    :host {
      position: relative;
      display: block;
      --w: 100cqw;
      --strip: 1.7em;
      --gap: 8px;
      /* A box in the line, and with a worker: closer to whoever looks. */
      --b: min(12cqw, 52px);
      --near: min(14.6cqw, 58px);
      --bay: calc((var(--w) - 3 * var(--gap)) / 4);
      --bays-x: 0px;
      --bays-h: calc(2 * var(--near) + var(--strip) + 8px);
      --pitch: calc(var(--w) / 8);
      --line-end: var(--w);
      --line-y: calc(var(--bays-h) + 12px);
      height: calc(var(--line-y) + var(--strip) + var(--b) + 6px);
      font-size: var(--fs-label);
      line-height: 1;
      user-select: none;
      -webkit-user-select: none;
    }
    /* What the boxes stand on. */
    .y-line {
      position: absolute;
      bottom: var(--line-y);
      left: 0;
      width: var(--line-end);
      height: var(--strip);
      padding: 0 0.7em;
      border: 1.5px solid var(--pp-ink-2);
      border-radius: 0.45em;
      background: color-mix(in srgb, var(--pp-sand), var(--pp-well) 35%);
      line-height: calc(var(--strip) - 3px);
      font-weight: 700;
    }
    .y-bay {
      position: absolute;
      bottom: 0;
      left: calc(var(--bays-x) + (var(--n) - 1) * (var(--bay) + var(--gap)));
      display: flex;
      align-items: flex-end;
      width: var(--bay);
      height: var(--bays-h);
      padding: 0;
      border: 1.5px solid var(--ink);
      border-radius: 0.6em;
      background: #fffdf9;
      box-shadow: 2px 3px 0 var(--ink);
      color: inherit;
      font: inherit;
      overflow: hidden;
      cursor: pointer;
      touch-action: manipulation;

      b {
        flex: 1;
        height: calc(var(--strip) - 1.5px);
        border-top: 1.5px solid var(--ink);
        background: var(--e-hat);
        line-height: calc(var(--strip) - 3px);
        font-weight: 800;
      }
      &:hover {
        background: color-mix(in srgb, var(--e-hat) 28%, #fffdf9);
      }
      &:active {
        box-shadow: 0 1px 0 var(--ink);
        translate: 1px 2px;
      }
      &[aria-disabled] {
        border-color: var(--pp-ink-2);
        background: #fffdf9;
        box-shadow: none;
        translate: none;
        cursor: default;
      }
    }
    .y-box {
      position: absolute;
      bottom: 0;
      left: 0;
      width: var(--b);
      height: var(--b);
      --x: calc(var(--line-end) - (var(--turn) + 0.5) * var(--pitch));
      --y: calc(var(--line-y) + var(--strip));
      translate: calc(var(--x) - var(--b) / 2) 0;
      transition:
        translate 0.24s ease-out,
        width 0.24s,
        height 0.24s;
      pointer-events: none;

      &.is-given {
        --x: calc(
          var(--bays-x) + (var(--n) - 1) * (var(--bay) + var(--gap)) + var(--bay) / 2 +
            var(--side) * var(--near)
        );
        --b: var(--near);
        --y: calc(var(--strip) + var(--up) * var(--b));
        animation: y-hop 0.24s;
      }
      svg {
        display: block;
        width: 100%;
        height: 100%;
        translate: 0 calc(-1 * var(--y));
        transition: translate 0.24s ease-in-out;
      }
    }
    /* Through the air, over the wall of whoever is closer. */
    @keyframes y-hop {
      50% {
        transform: translateY(-85%);
        animation-timing-function: ease-in;
      }
    }
    .is-next svg {
      animation: y-next 0.55s ease-in-out infinite alternate;
    }
    @keyframes y-next {
      from {
        transform: translateY(-1px);
      }
      to {
        transform: translateY(-15%);
      }
    }
    .is-held svg {
      animation: y-held 0.16s ease-in-out infinite alternate;
    }
    @keyframes y-held {
      from {
        transform: rotate(-3.5deg);
      }
      to {
        transform: rotate(3.5deg);
      }
    }
    @container e-demo (min-width: 640px) {
      :host {
        --u: var(--e-u);
        --gap: calc(8 * var(--u));
        --bay: calc(118 * var(--u));
        --bays-x: calc(var(--w) - 500 * var(--u));
        --line-end: calc(var(--bays-x) - 16 * var(--u));
        --line-y: 0px;
        --pitch: min(var(--line-end) / 8, 94 * var(--u));
        --b: calc(var(--pitch) - 6 * var(--u));
        --near: var(--b);
        height: var(--bays-h);
      }
    }
    @include standing {
      :host {
        --b: min(11cqw, 48px);
        --near: min(12.4cqw, 54px);
        --bays-h: calc(2 * var(--near) + var(--strip) + 6px);
        --line-y: calc(var(--bays-h) + 9px);
      }
    }
    @include lying {
      :host {
        --w: var(--e-toy);
        --gap: 6px;
        --b: calc(var(--w) / 8 - 2px);
        --near: min(calc(var(--bay) * 0.62), calc((100vh - 282px) / 2));
        --bays-h: calc(2 * var(--near) + var(--strip) + 6px);
        --line-y: calc(var(--bays-h) + 9px);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .y-box,
      .y-box.is-given,
      .y-box svg {
        transition: none;
        animation: none;
      }
      .is-next svg {
        transform: translateY(-10%);
      }
    }
  `,
})
export class PoolYard {
  readonly pile = input.required<Pile>();
  readonly workers = input.required<number>();
  /** The boxes were opened once: it is known how heavy each one is. */
  readonly seen = input(false);
  /** There are boxes in the line and nobody is working: they can be given out by hand. */
  readonly canGive = input(false);
  /** The next box is for that worker. */
  readonly given = output<number>();

  private readonly bays = viewChildren<ElementRef<HTMLElement>>('bay');
  protected readonly hatOf = hatOf;
  protected readonly team = computed(() => Array.from({ length: this.workers() }, (_, i) => i + 1));
  protected readonly places = computed(() => placesOf(this.pile()));

  /** This is what has to be touched: they hop, one after the other. */
  beckon(): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.bays().forEach(({ nativeElement }, i) =>
      nativeElement.animate([{ translate: '0 0' }, { translate: '0 -7px' }, { translate: '0 0' }], {
        duration: 280,
        delay: i * 70,
        easing: 'ease-out',
      }),
    );
  }

  protected isHeld(box: Box): boolean {
    return box.worker !== null && openBox(this.pile(), box.worker) === box;
  }
  protected nameOf(n: number): string {
    const has = stackOf(this.pile(), n).length;
    return `Darle la que sigue al worker ${n}. Tiene ${has === 1 ? '1 caja' : `${has} cajas`}.`;
  }
  protected touch(n: number): void {
    if (this.canGive()) this.given.emit(n);
  }
}
