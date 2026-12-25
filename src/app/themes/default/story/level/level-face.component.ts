import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MAIN_BODY, WORKER_BODY } from '../scene/scene.art';
import { COMPOSITOR_BODY, COMPOSITOR_CAP, COMPOSITOR_VISOR } from './compositor.art';
import type { Face } from './level.play';

/**
 * The face of main, the worker or the compositor, small: on a button, a bar or a row it says whose it is.
 * It is the same drawing of the scene, seen from the chest up. As wide as two letters.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-level-face',
  template: `
    @if (who() === 'main') {
      <svg viewBox="-112 -258 232 176" aria-hidden="true">
        <path class="main" [attr.d]="mainBody" />
        <path class="gold" d="M-28 -200L-34 -238L-10 -218L10 -248L30 -218L54 -238L48 -200Z" />
        <g transform="translate(14 -140)">
          <ellipse class="eye" cx="-28" cy="2" rx="17" ry="19" />
          <ellipse class="eye" cx="30" cy="0" rx="21" ry="24" />
          <circle class="ink" cx="-26" cy="4" r="9" />
          <circle class="ink" cx="32" cy="3" r="11" />
          <path class="line" d="M-8 32Q6 46 20 32" />
        </g>
      </svg>
    } @else if (who() === 'compositor') {
      <svg viewBox="-66 -128 160 121" aria-hidden="true">
        <path class="compositor" [attr.d]="compositorBody" />
        <ellipse class="eye" cx="-13" cy="-50" rx="13" ry="14" />
        <ellipse class="eye" cx="22" cy="-51" rx="16" ry="17" />
        <circle class="ink" cx="-11" cy="-49" r="7" />
        <circle class="ink" cx="24" cy="-49" r="8" />
        <path class="cap" [attr.d]="compositorCap" />
        <path class="visor" [attr.d]="compositorVisor" />
      </svg>
    } @else {
      <svg viewBox="-76 -196 158 120" aria-hidden="true" [class.other]="who() === 'other'">
        <path class="worker" [attr.d]="workerBody" />
        <g transform="translate(10 -96)">
          <ellipse class="eye" cx="-20" cy="0" rx="13" ry="14" />
          <ellipse class="eye" cx="21" cy="-1" rx="16" ry="17" />
          <circle class="ink" cx="-18" cy="1" r="7" />
          <circle class="ink" cx="23" cy="1" r="8" />
        </g>
        <path class="hat" d="M-44 -134C-44 -168 -20 -186 8 -186C36 -186 60 -168 60 -134Z" />
        <rect class="hat brim" x="-54" y="-138" width="124" height="13" rx="6.5" />
      </svg>
    }
  `,
  styles: [
    `
      :host {
        display: inline-block;
        flex: none;
        width: 2em;
      }
      svg {
        display: block;
        width: 100%;
        stroke: var(--ink);
        stroke-width: 8;
        stroke-linejoin: round;
        stroke-linecap: round;
      }
      .main {
        fill: var(--pp-peach);
      }
      .worker {
        fill: #d9cbf4;
        stroke-width: 6;
      }
      .compositor {
        fill: #8fd3cd;
        stroke-width: 6;
      }
      .cap {
        fill: #57aea6;
        stroke-width: 6;
      }
      .visor {
        fill: var(--pp-sand);
        stroke-width: 6;
      }
      .gold {
        fill: #f3c24f;
      }
      .hat {
        fill: #a9d99a;
        stroke-width: 6;
      }
      .brim {
        fill: var(--pp-green-3);
      }
      .other .hat {
        fill: #f2aecb;
      }
      .other .brim {
        fill: color-mix(in srgb, #f2aecb, var(--ink) 18%);
      }
      .eye {
        fill: #fffdf8;
        stroke-width: 5;
      }
      .ink {
        fill: var(--ink);
        stroke: none;
      }
      .line {
        fill: none;
        stroke-width: 7;
      }
    `,
  ],
})
export class LevelFace {
  readonly who = input.required<Face>();
  protected readonly mainBody = MAIN_BODY;
  protected readonly workerBody = WORKER_BODY;
  protected readonly compositorBody = COMPOSITOR_BODY;
  protected readonly compositorCap = COMPOSITOR_CAP;
  protected readonly compositorVisor = COMPOSITOR_VISOR;
}
