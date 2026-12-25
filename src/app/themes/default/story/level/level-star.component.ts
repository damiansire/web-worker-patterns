import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** A star of the level, won or still empty. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-level-star',
  template: `
    <svg viewBox="-12 -12 24 24" aria-hidden="true">
      <path
        d="M0 -10.5L3.1 -3.6L10.6 -2.9L4.9 2.1L6.6 9.5L0 5.6L-6.6 9.5L-4.9 2.1L-10.6 -2.9L-3.1 -3.6Z"
        [class.is-on]="on()"
      />
    </svg>
  `,
  styles: [
    `
      :host {
        display: inline-block;
        flex: none;
        width: 1.4em;
      }
      svg {
        display: block;
        width: 100%;
        overflow: visible;
      }
      path {
        fill: var(--pp-well);
        stroke: var(--ink);
        stroke-width: 1.8;
        stroke-linejoin: round;
      }
      path.is-on {
        fill: #f3c24f;
      }
    `,
  ],
})
export class LevelStar {
  readonly on = input(false);
}
