import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The small door of the home: it is ajar, and a worker looks out of it. It opens a bit more when the
 * link it goes in is about to be pressed. It is as tall as `font-size` says.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-small-door',
  template: `
    <svg viewBox="0 0 44 56" aria-hidden="true">
      <clipPath id="small-door-hole"><path d="M7 6.500H37V54H7Z" /></clipPath>
      <path class="frame" d="M2 54.500V5Q2 2 5 2H39Q42 2 42 5V54.500Z" />
      <g clip-path="url(#small-door-hole)">
        <path class="hole" d="M7 6.500H37V54H7Z" />
        <g class="who">
          <path
            class="skin"
            d="M-12 2C-16 -9 -15 -22 -7 -26C-1 -29 6 -29 11 -26C17 -21 16 -9 12 2Z"
          />
          <circle class="eye" cx="-3" cy="-17" r="3.200" />
          <circle class="eye" cx="6.500" cy="-17.300" r="4" />
          <circle class="ink" cx="-4.300" cy="-16.800" r="1.600" />
          <circle class="ink" cx="4.900" cy="-17" r="2" />
          <path class="mouth" d="M-1 -10.500Q2 -7.600 5 -10.500" />
          <path
            class="dome"
            d="M-11 -23.500C-11 -31 -5.500 -36 2 -36C9.500 -36 15 -31 15 -23.500Z"
          />
          <path class="brim" d="M-12.500 -25H16.500V-21.500H-12.500Z" />
        </g>
        <g class="leaf">
          <path d="M7 6.500H37V54H7Z" />
          <path class="inset" d="M12 12H32V27.500H12ZM12 33H32V49H12Z" />
          <circle class="knob" cx="32.500" cy="30.200" r="2.300" />
        </g>
      </g>
      <path class="edge" d="M7 54.500V6.500H37V54.500" />
    </svg>
  `,
  styles: `
    :host {
      display: inline-block;
      flex: none;
      width: 0.786em;
      height: 1em;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
      overflow: visible;
      stroke: var(--ink);
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .frame {
      fill: var(--pp-sand);
      stroke-width: 2.4;
    }
    .hole,
    .ink {
      fill: var(--pp-ink-2);
      stroke: none;
    }
    .edge,
    .mouth {
      fill: none;
    }
    .skin {
      fill: #d9cbf4;
    }
    .eye {
      fill: #fffdf8;
      stroke-width: 1.5;
    }
    .dome {
      fill: #a9d99a;
    }
    .brim {
      fill: var(--pp-green-3);
    }
    .who {
      transform: translate(28px, 55px) rotate(-7deg);
      transition: transform 0.26s cubic-bezier(0.3, 1.7, 0.5, 1);
    }
    .leaf {
      fill: var(--pp-violet-2);
      transform: scaleX(0.4);
      transform-origin: 7px 0;
      transition: transform 0.26s cubic-bezier(0.3, 1.5, 0.5, 1);
    }
    .inset {
      fill: var(--pp-violet);
      stroke-width: 1.6;
    }
    .knob {
      fill: #f3c24f;
      stroke-width: 1.4;
    }
    :host-context(a:is(:hover, :focus-visible)) {
      .who {
        transform: translate(23.5px, 53px) rotate(-4deg);
      }
      .leaf {
        transform: scaleX(0.16);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .who,
      .leaf {
        transition: none;
      }
    }
  `,
})
export class SmallDoor {}
