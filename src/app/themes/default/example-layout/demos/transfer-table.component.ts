import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChildren,
} from '@angular/core';
import type { ThingId } from '../../../../core/services/transfer-demo.service';
import { Act, TransferPicture } from './transfer-picture.component';
import { Thing, What, whatOf } from './transfer-things.logic';

/** What main does with his brush: it waits, he paints his photo, or looks for the one he gave. */
export type Brush = 'rest' | 'paint' | 'miss';

/** Under each thing, and for whoever does not see it. */
interface Name {
  short: string;
  long: string;
}
const NAMES: Record<What, Name> = {
  heap: { short: 'cositas', long: 'Miles de cositas sueltas' },
  box: { short: 'en una caja', long: 'Una caja con todas las cositas' },
  photo: { short: 'una foto', long: 'Una foto' },
  portrait: { short: 'para pintar', long: 'Una foto que main va a pintar' },
};
const PAINTED: Name = { short: 'con bigotes', long: 'La foto que main pintó' };

/**
 * Who has what in lesson 07: the place of main and the place of the worker for each thing. What
 * is given leaves its place empty; of what is copied there are two. Wide, the places of each one
 * are under him; narrow, main's go above.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-transfer-table',
  imports: [TransferPicture],
  template: `
    <p class="t-who">Tiene main</p>
    <p class="t-who is-theirs">Tiene el worker</p>
    <button
      type="button"
      class="t-again"
      [class.is-off]="!canRestart()"
      [disabled]="!canRestart()"
      (click)="startOver()"
    >
      De nuevo
    </button>
    @for (thing of things(); track thing.id; let i = $index) {
      <button
        #place
        type="button"
        class="t-place"
        [class.is-empty]="!thing.mine"
        [style.--i]="i"
        [attr.aria-pressed]="picked() === thing.id"
        [attr.aria-disabled]="isLeft(thing) ? null : true"
        [attr.aria-label]="labelOf(thing)"
        (click)="touch(thing)"
      >
        {{ thing.mine ? nameOf(thing).short : '' }}
      </button>
      <span class="t-place is-theirs is-empty" [style.--i]="i"></span>
    }
    @for (thing of things(); track thing.id; let i = $index) {
      @if (thing.mine && thing.theirs; as copy) {
        <span class="t-thing is-theirs is-copy" [style.--i]="i">
          <default-transfer-picture [picture]="copy" />
        </span>
      }
      <span
        class="t-thing"
        [class.is-theirs]="!thing.mine"
        [class.is-picked]="picked() === thing.id"
        [style.--i]="i"
      >
        <default-transfer-picture
          [picture]="whatOf(thing)"
          [act]="picked() === thing.id ? act() : null"
          [moustache]="thing.id === 'portrait' && painted()"
        />
      </span>
    }
    <svg class="t-brush" viewBox="0 0 40 84" aria-hidden="true" [attr.data-brush]="brush()">
      <g class="t-drops">
        <path d="M-34 40a4 4 0 1 0 .1 0ZM-20 52a3 3 0 1 0 .1 0ZM-46 56a2.4 2.4 0 1 0 .1 0Z" />
      </g>
      <g class="t-tool">
        <rect class="t-handle" x="14" y="2" width="12" height="42" rx="6" />
        <rect class="t-ring" x="11.5" y="42" width="17" height="11" rx="2" />
        <path class="t-tip" d="M12 53H28C31 63 27 71 20 80C13 71 9 63 12 53Z" />
      </g>
    </svg>
  `,
  styles: `
    @use '../small' as *;

    :host {
      position: relative;
      display: block;
      --all: 100cqw;
      --gap: 8px;
      --who: 1.5em;
      --name: 1.7em;
      --w: calc((var(--all) - 2 * var(--gap)) / 3);
      --h: calc(var(--w) * 0.7);
      --main-x: 0px;
      --worker-x: 0px;
      --main-y: var(--who);
      --worker-y: calc(2 * var(--who) + var(--h) + var(--name) + 6px);
      height: calc(var(--worker-y) + var(--h));
      font-size: var(--fs-label);
      line-height: 1.3;
      user-select: none;
      -webkit-user-select: none;
    }
    .t-who {
      position: absolute;
      top: 0;
      left: 0;
      color: var(--ink-muted);

      &.is-theirs {
        top: calc(var(--worker-y) - var(--who));
        right: 0;
        left: auto;
      }
    }
    .t-place,
    .t-thing {
      --x: calc(var(--main-x) + var(--i) * (var(--w) + var(--gap)));
      --y: var(--main-y);
      position: absolute;
      left: 0;
      top: 0;
      width: var(--w);
      height: var(--h);

      &.is-theirs {
        --x: calc(var(--worker-x) + var(--i) * (var(--w) + var(--gap)));
        --y: var(--worker-y);
      }
    }
    .t-place {
      translate: var(--x) var(--y);
      height: calc(var(--h) + var(--name));
      padding: var(--h) 0 0;
      border: 1.5px solid var(--ink);
      border-radius: 0.6em;
      background: #fffdf9;
      box-shadow: 2px 3px 0 var(--ink);
      color: inherit;
      font: inherit;
      line-height: calc(var(--name) - 3px);
      cursor: pointer;
      touch-action: manipulation;

      &:hover {
        background: color-mix(in srgb, var(--pp-peach) 35%, #fffdf9);
      }
      &[aria-pressed='true'] {
        background: var(--pp-peach);
        font-weight: 800;
      }
      &[aria-disabled] {
        border-color: var(--pp-line-strong);
        box-shadow: none;
        cursor: default;
      }
      &[aria-disabled]:not([aria-pressed='true']) {
        background: none;
        color: var(--ink-muted);
      }
      &.is-empty {
        border-style: dashed;
      }
      &.is-theirs {
        height: var(--h);
        border-color: var(--pp-line-strong);
        background: none;
        box-shadow: none;
      }
      /* On the smallest phones, the longest name still in one line. */
      @media (max-width: 350px) {
        letter-spacing: -0.07em;
      }
    }
    .t-thing {
      translate: var(--x) 0;
      transition: translate 0.45s ease-in-out;
      pointer-events: none;

      default-transfer-picture {
        height: 100%;
        padding: 4% 6% 2%;
        translate: 0 var(--y);
        transition:
          translate 0.45s ease-in-out,
          transform 0.18s ease-out;
      }
      /* The one that leaves goes over the others. */
      &.is-picked,
      &.is-copy {
        z-index: 1;
      }
      &.is-picked default-transfer-picture {
        transform: translateY(-7%) rotate(-2deg);
      }
      &.is-theirs {
        animation: t-hop 0.45s;
      }
      /* It comes out of main's, which does not move. */
      &.is-copy {
        animation:
          t-hop 0.45s,
          t-copy-x 0.45s ease-in-out;

        default-transfer-picture {
          animation: t-copy-y 0.45s ease-in-out;
        }
      }
    }
    @keyframes t-hop {
      50% {
        transform: scale(1.12);
      }
    }
    @keyframes t-copy-x {
      from {
        translate: calc(var(--main-x) + var(--i) * (var(--w) + var(--gap))) 0;
      }
    }
    @keyframes t-copy-y {
      from {
        translate: 0 var(--main-y);
      }
    }
    /* Main's own: it stays with him when the photo leaves. */
    .t-brush {
      --bw: calc(var(--w) * 0.2);
      position: absolute;
      z-index: 1;
      top: calc(var(--main-y) + var(--h) * 0.3);
      left: calc(var(--main-x) + 3 * var(--w) + 2 * var(--gap) - var(--bw) * 1.15);
      width: var(--bw);
      overflow: visible;
      stroke: var(--ink);
      stroke-width: 3.4;
      stroke-linejoin: round;
      pointer-events: none;
    }
    .t-tool {
      transform-origin: 20px 80px;
      transform: rotate(16deg);
      transition: transform 0.2s ease-in-out;
    }
    .t-handle {
      fill: #b98a5e;
    }
    .t-ring {
      fill: #f3c24f;
    }
    .t-tip {
      fill: var(--ink);
    }
    .t-drops {
      fill: var(--ink);
      stroke: none;
      opacity: 0;
    }
    [data-brush='paint'] .t-tool {
      animation: t-paint 0.8s ease-in-out;
    }
    @keyframes t-paint {
      0%,
      100% {
        transform: rotate(16deg);
      }
      15% {
        transform: translate(-104px, -20px) rotate(24deg);
      }
      85% {
        transform: translate(-28px, -20px) rotate(24deg);
      }
    }
    [data-brush='miss'] {
      .t-tool {
        animation: t-miss 0.9s ease-in-out;
      }
      .t-drops {
        opacity: 1;
        transition: opacity 0.1s 0.35s;
      }
    }
    @keyframes t-miss {
      0%,
      100% {
        transform: rotate(16deg);
      }
      20%,
      60% {
        transform: translate(-84px, -16px) rotate(24deg);
      }
      40%,
      80% {
        transform: translate(-40px, -16px) rotate(24deg);
      }
    }
    .t-again {
      position: absolute;
      top: calc(var(--who) - 44px);
      left: calc(var(--main-x) + 3 * var(--w) + 2 * var(--gap));
      height: 44px;
      padding: 18px 0 0 1em;
      border: 0;
      background: none;
      color: var(--ink-muted);
      font: inherit;
      font-weight: 600;
      white-space: nowrap;
      text-decoration: underline;
      text-underline-offset: 3px;
      translate: -100% 0;
      cursor: pointer;

      &:hover {
        color: var(--ink);
      }
      &.is-off {
        visibility: hidden;
      }
    }
    /*
     * A window that is not tall, or a laptop with the explanation open at its side: the two rows
     * and the buttons, as close as they fit.
     */
    @media (max-height: 760px), (min-width: 1000px) and (max-height: 1040px) {
      :host {
        --w: min(calc((var(--all) - 2 * var(--gap)) / 3), 8.4em);
        --worker-x: calc(var(--all) - 3 * var(--w) - 2 * var(--gap));
      }
    }
    @container e-demo (min-width: 640px) {
      :host {
        --mid: calc(120 * var(--e-u));
        --gap: calc(10 * var(--e-u));
        --w: min(calc((var(--all) - var(--mid) - 4 * var(--gap)) / 6), calc(176 * var(--e-u)));
        --worker-x: calc(var(--all) - 3 * var(--w) - 2 * var(--gap));
        --worker-y: var(--main-y);
        height: calc(var(--who) + var(--h) + var(--name));
      }
      .t-who.is-theirs {
        top: 0;
      }
      @keyframes t-hop {
        50% {
          transform: translateY(-28%) scale(1.06);
        }
      }
    }
    @include standing {
      :host {
        --h: calc(var(--w) * 0.58);
      }
    }
    @include lying {
      :host {
        --all: var(--e-toy);
        --gap: 6px;
        --name: 2.5em;
        --h: min(calc(var(--w) * 0.7), calc((100vh - 248px) / 2));
      }
      /* The longest names take two lines. */
      .t-place {
        line-height: 1.1;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .t-thing,
      .t-thing.is-theirs,
      .t-thing default-transfer-picture,
      .t-thing.is-copy default-transfer-picture,
      .t-tool {
        transition: none;
        animation: none !important;
      }
    }
  `,
})
export class TransferTable {
  readonly things = input.required<readonly Thing[]>();
  /** The one main has in his hands. */
  readonly picked = input<ThingId | null>(null);
  /** Something is on its way: nothing else can be touched. */
  readonly busy = input(false);
  readonly act = input<Act>(null);
  readonly brush = input<Brush>('rest');
  readonly painted = input(false);
  readonly canRestart = input(false);

  readonly pick = output<ThingId>();
  readonly again = output<void>();

  private readonly places = viewChildren<ElementRef<HTMLElement>>('place');
  protected readonly whatOf = whatOf;

  /** Main has it, and still has to send it. */
  protected isLeft(thing: Thing): boolean {
    return thing.mine && !thing.sent;
  }
  protected touch(thing: Thing): void {
    if (!this.busy() && this.isLeft(thing)) this.pick.emit(thing.id);
  }
  protected startOver(): void {
    if (this.busy()) return;
    this.again.emit();
    // This button goes away: the focus goes to the first thing, which is the one in his hands.
    this.places()[0].nativeElement.focus({ preventScroll: true });
  }
  protected nameOf(thing: Thing): Name {
    const done = this.painted() && this.brush() === 'rest';
    return thing.needed && done ? PAINTED : NAMES[whatOf(thing)];
  }
  protected labelOf(thing: Thing): string {
    const { long } = this.nameOf(thing);
    if (!thing.mine) return `${long}: la tiene el worker.`;
    return thing.theirs ? `${long}. El worker tiene una copia.` : `${long}.`;
  }
}
