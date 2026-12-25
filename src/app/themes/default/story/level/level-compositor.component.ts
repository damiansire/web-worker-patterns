import { ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';
import { COMPOSITOR_BODY, COMPOSITOR_CAP, COMPOSITOR_VISOR } from './compositor.art';

/** What is drawn, around the origin of his drawing: the hatch, the crank and himself. */
const BOX = { x: -110, y: -140, w: 270, h: 190 };

/**
 * The compositor, under the hatch in front of "tu página", with a crank and a belt that goes into
 * it. Until he is asked to come out, all there is to see is a hand that turns it.
 *
 * He goes over the scene and not in it: his crank has to turn with main busy, and for that the
 * browser wants pieces of HTML that only change their `transform`. Everything that turns starts at
 * the same time and takes the same, so the hand never lets go of the handle.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-level-compositor',
  host: {
    'aria-hidden': 'true',
    '[class.is-out]': 'out()',
    '[class.is-resting]': '!cranks()',
    '[class.is-talking]': 'talking()',
  },
  template: `
    <svg class="all" [attr.viewBox]="view">
      <ellipse class="light" cx="24" cy="6" rx="112" ry="26" />
    </svg>
    <svg class="all belt" [attr.viewBox]="view">
      <path class="belt-ink" d="M80 -38V-140M104 -38V-140" />
      <path class="belt-in" d="M80 -38V-140M104 -38V-140" />
    </svg>
    <svg class="all" [attr.viewBox]="view">
      <g class="lid">
        <path class="wood" d="M-58 -12L-65 -74H65L58 -12Z" />
        <path class="line" d="M-61 -40H61M-9 -58H9" />
      </g>
      <path class="hole" d="M-58 -12H58L68 13H-68Z" />
      <g class="ajar">
        <path class="wood" d="M-58 -12H58L63 -3H-63Z" />
        <path class="edge" d="M-63 -3H63V3H-63Z" />
      </g>
      <path class="wood" d="M82 13L89 -36H95L102 13Z" />
    </svg>
    <div class="turns wheel">
      <svg viewBox="-34 -34 68 68">
        <circle class="disc" r="30" />
        <path class="line" d="M-30 0H30M-15 -26L15 26M-15 26L15 -26" />
        <circle class="hub" r="6" />
        <circle class="handle" cx="18" r="7" />
      </svg>
    </div>
    <div class="all under">
      <div class="turns">
        <svg class="arm" viewBox="-80 -20 100 130">
          <g class="hidden-arm">
            <path class="arm-ink" d="M0 0C-4 24 -22 40 -40 58C-50 68 -58 84 -60 106" />
            <path class="arm-in" d="M0 0C-4 24 -22 40 -40 58C-50 68 -58 84 -60 106" />
          </g>
          <g class="his-arm">
            <path class="arm-ink" d="M0 0C-16 10 -40 8 -66 0" />
            <path class="arm-in" d="M0 0C-16 10 -40 8 -66 0" />
          </g>
          <circle class="dark" r="11" />
        </svg>
      </div>
      <div #him class="all him" (pointerdown)="hop()">
        <div class="all bob">
          <svg class="all" [attr.viewBox]="view">
            <path class="arm-ink" d="M-44 -42C-70 -40 -74 -14 -52 -6" />
            <path class="arm-in" d="M-44 -42C-70 -40 -74 -14 -52 -6" />
            <path class="skin" [attr.d]="body" />
            <ellipse class="belly" cx="5" cy="-8" rx="29" ry="22" />
            <circle class="dark" cx="-48" cy="-5" r="10" />
            <g class="eye" transform="translate(-13 -53)">
              <ellipse class="white" rx="11" ry="12.3" />
              <circle class="ink pupil" r="5.7" />
            </g>
            <g class="eye" transform="translate(21 -54)">
              <ellipse class="white" rx="14" ry="15.7" />
              <circle class="ink pupil" r="7.3" />
            </g>
            <ellipse class="cheek" cx="-21" cy="-35" rx="8" ry="4.5" />
            <ellipse class="cheek" cx="37" cy="-35" rx="9" ry="5" />
            <path class="mouth" d="M-1 -32Q8 -23 17 -32" />
            <path class="cap" [attr.d]="cap" />
            <path class="visor" [attr.d]="visor" />
            <circle class="visor" cx="7" cy="-117" r="5" />
          </svg>
        </div>
      </div>
    </div>
    <svg class="all" [attr.viewBox]="view">
      <path class="line" d="M-68 13H68" />
      <g class="name">
        <rect x="-68" y="17" width="136" height="29" rx="9" />
        <text x="0" y="38" text-anchor="middle">compositor</text>
      </g>
    </svg>
  `,
  styleUrl: './level-compositor.component.scss',
})
export class LevelCompositor {
  /** He came out. */
  readonly out = input(false);
  /** Something of his is moving. */
  readonly cranks = input(true);
  readonly talking = input(false);

  protected readonly view = `${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`;
  protected readonly body = COMPOSITOR_BODY;
  protected readonly cap = COMPOSITOR_CAP;
  protected readonly visor = COMPOSITOR_VISOR;
  private readonly him = viewChild.required<ElementRef<HTMLElement>>('him');

  /** Touched, he jumps a little. Just for fun: there is nothing to miss with the keyboard. */
  protected hop(): void {
    this.him().nativeElement.animate({ translate: ['0 0', '0 -7%', '0 0'] }, 300);
  }
}
