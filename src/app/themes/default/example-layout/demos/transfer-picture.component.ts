import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { heapOf } from '../../story/story.heap';
import { What } from './transfer-things.logic';

/** What is happening to it: it could not be given, or its things are going into the box. */
export type Act = 'refused' | 'packing' | null;

const HEAP = heapOf(64, 86, 108, 1.4);
const CROWN = 'M-38 4L-44 -34L-20 -14L0 -44L20 -14L44 -34L38 4Z';

/** What main hands over in lesson 07, drawn in 120 x 84. What it measures is up to its place. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-transfer-picture',
  template: `
    <svg viewBox="0 0 120 84" aria-hidden="true" [attr.data-act]="act()">
      @if (picture() === 'photo' || picture() === 'portrait') {
        <rect class="print" x="4" y="5" width="112" height="75" rx="3" />
        <svg x="11" y="12" width="98" height="61" viewBox="0 0 98 61">
          @if (picture() === 'photo') {
            <rect class="sky" width="98" height="61" />
            <circle class="gold" cx="80" cy="13" r="7.5" />
            <path
              class="white soft"
              d="M11 18C6 18 6 11 11 11C12 5 21 4 23 9.5C28 8 32 14 28 18Z"
            />
            <path
              class="sea"
              d="M-3 29Q3 26 9 29T21 29T33 29T45 29T57 29T69 29T81 29T93 29T105 29V48H-3Z"
            />
            <path class="white" d="M13 26V13L24 26Z" />
            <path class="rust" d="M6 28.5H28L23.5 34H11Z" />
            <path class="sand" d="M-3 46Q26 37 53 42T101 41V64H-3Z" />
            <path
              class="castle"
              d="M33 57V38H36.5V41.5H40V38H43.5V41.5H46V30H49.5V33.5H53V30H56.5V33.5H60V41.5H62.5V38H66V41.5H69.5V38H73V57Z"
            />
            <path class="ink" d="M48.5 57V51A4.5 4.5 0 0 1 57.5 51V57Z" />
            <path class="gold" transform="translate(53 28.5) scale(0.23)" [attr.d]="CROWN" />
            <path
              class="rust"
              d="M81 53C79 47 85 45.5 88 46C92 45.5 97 48 95 53Q88 57 81 53ZM80 47A3.4 3.4 0 1 1 78 42L79.5 44.5"
            />
            <path class="line" d="M86 46V42.5M91 46V42.5" />
          } @else {
            <rect class="wall" width="98" height="61" />
            <g transform="translate(45.8 78) scale(0.4)">
              <path
                class="worker"
                d="M-56 -5C-74 -48 -70 -116 -30 -138C-6 -150 30 -149 50 -135C80 -110 76 -44 58 -5C40 5 -38 5 -56 -5Z"
              />
              <g transform="translate(10 -96)">
                <ellipse class="cheek" cx="-26" cy="18" rx="9" ry="5" />
                <ellipse class="cheek" cx="36" cy="16" rx="10" ry="5" />
                <ellipse class="eye" cx="-20" rx="11" ry="12.3" />
                <ellipse class="eye" cx="20" cy="-1" rx="14" ry="15.7" />
                <circle class="ink" cx="-18" r="5.7" />
                <circle class="ink" cx="20" r="7.3" />
                <circle class="shine" cx="-16" cy="-2.4" r="2" />
                <circle class="shine" cx="22.8" cy="-2.8" r="2.5" />
                <path class="line face" d="M-30 -20H-11M10 -23H32M-3 26H16" />
                <path
                  class="moustache"
                  [class.is-painted]="moustache()"
                  d="M6 13C-1 5 -13 7 -18 16C-22 23 -31 21 -33 13C-34 32 -7 35 6 20C19 35 47 32 46 12C44 21 35 23 31 16C26 7 13 5 6 13Z"
                />
              </g>
              <g transform="translate(8 -138)">
                <path class="hat" d="M-52 4C-52 -30 -28 -48 0 -48C28 -48 52 -30 52 4Z" />
                <rect class="hat-edge" x="-62" y="0" width="124" height="12" rx="6" />
                <circle class="gold" cx="0" cy="-22" r="9" />
              </g>
            </g>
          }
        </svg>
      } @else {
        @if (picture() === 'box') {
          <path class="inside box" d="M20 37L33 24H87L100 37Z" />
        }
        @if (picture() === 'heap' || act() === 'packing') {
          <g class="heap">
            @for (thing of heap; track $index) {
              <path [attr.d]="thing.shape" [attr.fill]="thing.color" [attr.transform]="thing.at" />
            }
          </g>
        }
        @if (picture() === 'box') {
          <rect class="carton box" x="20" y="36" width="80" height="44" rx="3" />
          <g class="lid">
            <path class="carton-top" d="M20 36L33 20H87L100 36Z" />
            <path class="tape" d="M53 20H67L70 36V47H50V36Z" />
          </g>
          <g class="label">
            <rect class="white" x="36" y="52" width="48" height="20" rx="3" />
            @for (thing of sample; track $index) {
              <path
                [attr.d]="thing.shape"
                [attr.fill]="thing.color"
                [attr.transform]="'translate(' + (47 + $index * 13) + ' 62) scale(0.52)'"
              />
            }
          </g>
        }
      }
    </svg>
  `,
  styles: `
    :host,
    svg {
      display: block;
    }
    :host > svg {
      width: 100%;
      height: 100%;
      overflow: visible;
    }
    path,
    rect,
    circle,
    ellipse {
      stroke: var(--ink);
      stroke-width: 1.8;
      stroke-linejoin: round;
      stroke-linecap: round;
    }
    .print,
    .white,
    .eye,
    .shine {
      fill: #fffdf9;
    }
    .soft,
    .shine,
    .cheek,
    .sky,
    .wall {
      stroke: none;
    }
    .print {
      stroke-width: 2.2;
    }
    .sky {
      fill: var(--pp-sky);
    }
    .sea {
      fill: #7fb7d2;
    }
    .sand {
      fill: #f3dcab;
    }
    .castle {
      fill: #e3b974;
    }
    .gold {
      fill: #f3c24f;
    }
    .rust {
      fill: var(--pp-rust);
    }
    .ink {
      fill: var(--ink);
    }
    .line {
      fill: none;
    }
    .wall {
      fill: #cfe0dd;
    }
    .worker {
      fill: #d9cbf4;
    }
    .hat {
      fill: #a9d99a;
    }
    .hat-edge {
      fill: var(--pp-green-3);
    }
    .cheek {
      fill: #f08d7c;
      opacity: 0.5;
    }
    :is(.worker, .hat, .hat-edge) {
      stroke-width: 4.6;
    }
    :is(.eye, .hat ~ .gold) {
      stroke-width: 3.4;
    }
    .face {
      stroke-width: 5;
    }
    .moustache {
      fill: var(--ink);
      stroke-width: 2;
      clip-path: inset(-20% 105% -20% -5%);

      &.is-painted {
        clip-path: inset(-20% -5%);
        transition: clip-path 0.55s 0.15s linear;
      }
    }
    .heap {
      transform: translate(60px, 79px) scale(0.52);

      path {
        fill-rule: evenodd;
        stroke-width: 2;
      }
    }
    .inside {
      fill: #6b5236;
    }
    .carton {
      fill: var(--pp-sand);
    }
    .carton-top {
      fill: color-mix(in srgb, var(--pp-sand), #fff 45%);
    }
    .tape {
      fill: color-mix(in srgb, var(--pp-sand), var(--ink) 16%);
      stroke-width: 1.2;
    }
    .label path {
      fill-rule: evenodd;
      stroke-width: 2.6;
    }

    /* It tries to leave, and falls back on the table. */
    [data-act='refused'] .heap {
      animation: t-refused 0.6s ease-in-out;
    }
    @keyframes t-refused {
      25% {
        transform: translate(72px, 62px) scale(0.5, 0.56);
      }
      45% {
        transform: translate(74px, 62px) scale(0.52);
      }
      65% {
        transform: translate(60px, 79px) scale(0.58, 0.42);
      }
      82% {
        transform: translate(60px, 79px) scale(0.5, 0.55);
      }
    }
    /* The box is put together around them, they sink, and the lid closes. */
    [data-act='packing'] {
      .box {
        transform-origin: 60px 80px;
        animation: t-box 0.22s ease-out both;
      }
      .heap {
        animation: t-sink 0.62s ease-in both;
      }
      .lid {
        transform-origin: 60px 36px;
        animation: t-lid 0.2s 0.55s ease-out both;
      }
      .label {
        transform-origin: 60px 62px;
        animation: t-label 0.2s 0.7s ease-out both;
      }
    }
    @keyframes t-box {
      from {
        transform: scaleY(0);
      }
    }
    @keyframes t-sink {
      15%,
      40% {
        transform: translate(60px, 74px) scale(0.36, 0.66);
      }
      95% {
        transform: translate(60px, 78px) scale(0.36, 0.2);
        opacity: 1;
      }
      100% {
        transform: translate(60px, 78px) scale(0.36, 0.2);
        opacity: 0;
      }
    }
    @keyframes t-lid {
      from {
        transform: scaleY(0);
      }
    }
    @keyframes t-label {
      from {
        transform: scale(0);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      [data-act] :is(.heap, .box, .lid, .label) {
        animation: none;
      }
      [data-act='packing'] .heap {
        display: none;
      }
      .moustache.is-painted {
        transition: none;
      }
    }
  `,
})
export class TransferPicture {
  readonly picture = input.required<What>();
  readonly act = input<Act>(null);
  /** Main painted a moustache on it: only on the one he has. */
  readonly moustache = input(false);

  protected readonly CROWN = CROWN;
  protected readonly heap = HEAP;
  /** What the label of the box shows: one of each. */
  protected readonly sample = heapOf(3, 0, 0);
}
