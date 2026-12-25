import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { heapOf } from './story.heap';

/**
 * How each one can be. Main, sitting: calm, watching the worker, puzzled, sorry, looking at what
 * he has at his feet, glad, or whistling with nothing to do. Behind his box: copying what is in
 * it, or wondering. The worker, sitting: calm, or with no idea of what to do. On its feet:
 * waiting with open arms, or holding its copy.
 */
export type MainPose =
  'sit' | 'watch' | 'doubt' | 'sorry' | 'peek' | 'glad' | 'whistle' | 'copy' | 'wonder';
export type WorkerPose = 'sit' | 'lost' | 'wait' | 'hold';

type Box = readonly [number, number, number, number];
const SITTING: Box = [-126, -254, 252, 272];
const BEHIND: Box = [-156, -254, 312, 292];
const SMALL: Box = [-90, -192, 180, 206];
/** What each pose takes, in units of the drawing: x, y, width, height. The feet are at 0,0. */
const BOX: Record<string, Box> = {
  'main copy': BEHIND,
  'main wonder': BEHIND,
  'worker sit': SMALL,
  'worker lost': SMALL,
  'worker wait': [-120, -192, 230, 214],
  'worker hold': [-111, -192, 230, 214],
};

/** Main with his eyes open: where he looks, his eyebrows and his mouth. */
const FACES: Partial<Record<MainPose, { at: string; brows: string; mouth: string }>> = {
  watch: {
    at: 'translate(5 0)',
    brows: 'M-44 -25Q-30 -34 -16 -28M12 -32Q28 -41 45 -34',
    mouth: 'M-5 29Q7 40 19 28',
  },
  doubt: {
    at: 'translate(1 -2)',
    brows: 'M-45 -20Q-31 -24 -15 -19M12 -41Q29 -52 46 -41',
    mouth: 'M-6 34Q0 28 7 32T20 29',
  },
  sorry: {
    at: 'translate(4 3)',
    brows: 'M-46 -20Q-33 -29 -17 -34M13 -38Q30 -34 47 -24',
    mouth: 'M-6 37Q7 25 20 36',
  },
  peek: {
    at: 'translate(0 7)',
    brows: 'M-44 -26Q-30 -35 -16 -29M12 -33Q28 -42 45 -35',
    mouth: 'M-2 33Q6 36 14 33',
  },
};

const PILE = heapOf(84, 106, 46);

/**
 * Main or the worker, drawn in one pose. It is a drawing and nothing else: what it measures is
 * up to whoever places it, with `--unit` (how long is one unit of the drawing).
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-story-figure',
  template: `
    <svg
      class="fg"
      aria-hidden="true"
      [attr.viewBox]="box().join(' ')"
      [style.--w]="box()[2]"
      [style.--h]="box()[3]"
    >
      @if (who() === 'main') {
        <ellipse class="shadow" rx="98" ry="13" />
        <g class="breath">
          <path
            class="main-skin"
            d="M-82 -6C-108 -66 -104 -168 -44 -198C-12 -214 34 -213 64 -196C112 -168 108 -64 84 -6C60 8 -60 8 -82 -6Z"
          />
          <ellipse class="main-belly" cx="10" cy="-58" rx="50" ry="40" />
          <rect class="tag" x="-22" y="-72" width="64" height="24" rx="12" />
          <text x="10" y="-55" font-size="14">main</text>

          <g transform="translate(14 -140)">
            <ellipse class="cheek" cx="-40" cy="26" rx="12" ry="6" />
            <ellipse class="cheek" cx="50" cy="24" rx="13" ry="6" />
            @if (face(); as face) {
              <ellipse class="eye" cx="-28" cy="2" rx="15" ry="16.8" />
              <ellipse class="eye" cx="28" rx="19" ry="21.3" />
              <g [attr.transform]="face.at">
                <circle class="ink" cx="-28" cy="2" r="7.8" />
                <circle class="white" cx="-25" cy="-1.6" r="2.7" />
                <circle class="ink" cx="28" r="9.9" />
                <circle class="white" cx="31.8" cy="-4.6" r="3.4" />
              </g>
              <path class="line" [attr.d]="face.brows + face.mouth" />
            }
            @switch (pose()) {
              @case ('sit') {
                <path class="line" d="M-41 6Q-28 -14 -15 6M12 4Q28 -21 44 4" />
                <path class="line" d="M-42 -33Q-30 -43 -16 -37M12 -41Q28 -50 44 -41" />
                <path class="line" d="M-8 28Q6 42 20 28" />
              }
              @case ('glad') {
                <path class="line" d="M-41 5Q-28 -17 -15 5M12 3Q28 -24 44 3" />
                <path class="line" d="M-43 -35Q-30 -47 -15 -40M12 -44Q28 -55 45 -45" />
                <path class="mouth" d="M-13 23Q6 29 25 22Q24 49 6 49Q-11 49 -13 23Z" />
                <path class="tongue" d="M-5 43Q6 33 17 42Q12 47 6 47Q0 47 -5 43Z" />
              }
              @case ('copy') {
                <g transform="translate(-28 2) scale(1 0.85)">
                  <ellipse class="eye" rx="15" ry="16.8" />
                  <circle class="ink" cx="2" cy="8" r="7.8" />
                  <circle class="white" cx="5" cy="4.4" r="2.7" />
                </g>
                <g transform="translate(28 0) scale(1 0.85)">
                  <ellipse class="eye" rx="19" ry="21.3" />
                  <circle class="ink" cx="2" cy="8" r="9.9" />
                  <circle class="white" cx="5.8" cy="3.4" r="3.4" />
                </g>
                <path class="line" d="M-44 -25Q-30 -31 -15 -21M12 -24Q28 -36 45 -31" />
                <path class="line" d="M-3 33Q6 36 15 33" />
              }
              @case ('wonder') {
                <g transform="translate(-28 2)">
                  <ellipse class="eye" rx="15" ry="16.8" />
                  <circle class="ink" cx="-5" cy="-4" r="7.8" />
                  <circle class="white" cx="-2" cy="-7.6" r="2.7" />
                </g>
                <g transform="translate(28 0)">
                  <ellipse class="eye" rx="19" ry="21.3" />
                  <circle class="ink" cx="-5" cy="-4" r="9.9" />
                  <circle class="white" cx="-1.2" cy="-8.6" r="3.4" />
                </g>
                <path class="line" d="M-46 -20Q-32 -33 -18 -37M14 -41Q30 -38 48 -24" />
                <ellipse class="ink" cx="6" cy="35" rx="9" ry="11" />
              }
              @case ('whistle') {
                <path class="line" d="M-41 0Q-28 9 -15 0M12 -2Q28 9 44 -2" />
                <path class="line" d="M-42 -29Q-30 -36 -16 -31M12 -35Q28 -43 44 -35" />
                <ellipse class="ink" cx="8" cy="33" rx="5.5" ry="6.5" />
              }
            }
          </g>
          <g transform="translate(10 -204)">
            <path class="gold" d="M-38 4L-44 -34L-20 -14L0 -44L20 -14L44 -34L38 4Z" />
            <path class="gold-dark" d="M-38 4L38 4L37 -4L-37 -4Z" />
            <circle class="gem" cx="0" cy="-8" r="5" />
          </g>
        </g>

        @if (pose() === 'copy' || pose() === 'wonder') {
          <g transform="scale(0.65) translate(-254 -606)">
            <path class="box-in" d="M54 524L22 504L46 482L82 496Z" />
            <path class="box-in" d="M454 524L486 504L462 482L426 496Z" />
            <path class="box-back" d="M54 530L82 496H426L454 530Z" />
          </g>
          <g class="heap" transform="translate(0 -52)">
            @for (thing of heap(); track $index) {
              <path [attr.d]="thing.shape" [attr.fill]="thing.color" [attr.transform]="thing.at" />
            }
          </g>
          @if (pose() === 'copy') {
            <g class="arms">
              <path class="arm-ink" d="M-80 -96Q-41.5 -85.6 -46 -46" />
              <path class="arm" d="M-80 -96Q-41.5 -85.6 -46 -46" />
              <circle class="main-dark" cx="-46" cy="-46" r="13" />
            </g>
          } @else {
            <path class="arm-ink" d="M-80 -96Q-109.8 -114.8 -112 -150" />
            <path class="arm" d="M-80 -96Q-109.8 -114.8 -112 -150" />
            <circle class="main-dark" cx="-112" cy="-150" r="13" />
          }
          <g [class]="pose() === 'copy' ? 'arms arms-r' : ''">
            <path class="arm-ink" d="M84 -96Q50.5 -79.8 66 -46" />
            <path class="arm" d="M84 -96Q50.5 -79.8 66 -46" />
            <circle class="main-dark" cx="66" cy="-46" r="13" />
          </g>
          <g transform="scale(0.65) translate(-254 -606)">
            <rect class="box-back" x="54" y="524" width="400" height="130" rx="12" />
            <rect class="box-in" x="54" y="524" width="400" height="122" rx="12" />
            <rect class="strap" x="54" y="544" width="400" height="10" />
            <text class="box-label" x="254" y="612" [attr.font-size]="boxFont()">
              {{ label() }}
            </text>
          </g>
        } @else {
          @if (pose() === 'glad') {
            <g class="arms arms-up">
              <path class="arm-ink" d="M-82 -100C-98 -108 -106 -124 -104 -144" />
              <path class="arm" d="M-82 -100C-98 -108 -106 -124 -104 -144" />
              <circle class="main-dark" cx="-104" cy="-148" r="13" />
              <path class="arm-ink" d="M86 -100C102 -108 110 -124 108 -144" />
              <path class="arm" d="M86 -100C102 -108 110 -124 108 -144" />
              <circle class="main-dark" cx="108" cy="-148" r="13" />
            </g>
          } @else {
            <g transform="translate(-80 -96)">
              <path class="arm-ink" d="M0 0C-16 10 -22 22 -14 34" />
              <path class="arm" d="M0 0C-16 10 -22 22 -14 34" />
              <circle class="main-dark" cx="-13" cy="36" r="13" />
            </g>
            <g transform="translate(84 -96)">
              <path class="arm-ink" d="M0 0C16 10 22 22 14 34" />
              <path class="arm" d="M0 0C16 10 22 22 14 34" />
              <circle class="main-dark" cx="13" cy="36" r="13" />
            </g>
          }
          <ellipse class="main-dark" cx="-54" cy="-12" rx="25" ry="23" />
          <ellipse class="sole" cx="-54" cy="-11" rx="14" ry="13" />
          <ellipse class="main-dark" cx="56" cy="-12" rx="25" ry="23" />
          <ellipse class="sole" cx="56" cy="-11" rx="14" ry="13" />
        }
        @if (pose() === 'whistle') {
          <path
            class="note"
            d="M112 -150a7 6 0 1 1 -1 -3V-184L132 -190V-159a7 6 0 1 1 -1 -3V-179L111 -173"
          />
          <path class="note note-2" d="M150 -196a7 6 0 1 1 -1 -3V-228L160 -218" />
        }
      } @else {
        <ellipse class="shadow" rx="66" ry="10" />
        <ellipse class="worker-dark" cx="-26" cy="-2" rx="20" ry="9" />
        <ellipse class="worker-dark" cx="30" cy="-2" rx="20" ry="9" />
        <g class="breath">
          <path
            class="worker-skin"
            d="M-56 -5C-74 -48 -70 -116 -30 -138C-6 -150 30 -149 50 -135C80 -110 76 -44 58 -5C40 5 -38 5 -56 -5Z"
          />
          <ellipse class="worker-belly" cx="8" cy="-42" rx="34" ry="28" />
          <rect class="tag" x="-27" y="-57" width="68" height="21" rx="10.5" />
          <text x="7" y="-42" font-size="12.5">worker</text>
          <g transform="translate(10 -96)">
            <ellipse class="eye" cx="-20" rx="11" ry="12.3" />
            <ellipse class="eye" cx="20" cy="-1" rx="14" ry="15.7" />
            <g [attr.transform]="looking()">
              <circle class="ink" cx="-20" r="5.7" />
              <circle class="white" cx="-17.8" cy="-2.6" r="2" />
              <circle class="ink" cx="20" cy="-1" r="7.3" />
              <circle class="white" cx="22.8" cy="-4.4" r="2.5" />
            </g>
            <path class="line thin" d="M-30 -22Q-21 -28 -11 -24M10 -26Q21 -32 33 -26" />
            <ellipse class="cheek" cx="-26" cy="18" rx="9" ry="5" />
            <ellipse class="cheek" cx="34" cy="16" rx="10" ry="5" />
            <path
              class="line"
              [attr.d]="
                pose() === 'wait' || pose() === 'lost' ? 'M-2 24Q6 27 14 24' : 'M-4 20Q6 30 16 20'
              "
            />
          </g>
          <g transform="translate(8 -138)">
            <path class="hat" d="M-52 4C-52 -30 -28 -48 0 -48C28 -48 52 -30 52 4Z" />
            <rect class="hat-dark" x="-62" y="0" width="124" height="12" rx="6" />
            <circle class="gold" cx="0" cy="-22" r="9" />
          </g>
        </g>
        @switch (pose()) {
          @case ('wait') {
            <g class="arms arms-open">
              <path class="arm-ink is-worker" d="M-54 -72Q-73.8 -94.8 -104 -96" />
              <path class="arm is-worker" d="M-54 -72Q-73.8 -94.8 -104 -96" />
              <circle class="worker-dark" cx="-104" cy="-96" r="11" />
              <path class="arm-ink is-worker" d="M58 -72Q62.1 -99.5 90 -100" />
              <path class="arm is-worker" d="M58 -72Q62.1 -99.5 90 -100" />
              <circle class="worker-dark" cx="90" cy="-100" r="11" />
            </g>
          }
          @case ('hold') {
            <g class="heap" transform="translate(4 -44) scale(0.68)">
              @for (thing of pile; track $index) {
                <path
                  [attr.d]="thing.shape"
                  [attr.fill]="thing.color"
                  [attr.transform]="thing.at"
                />
              }
            </g>
            <g transform="translate(4 -44) scale(0.45) translate(-254 -524)">
              <rect class="box-back" x="54" y="524" width="400" height="118" rx="12" />
              <rect class="box-in" x="54" y="524" width="400" height="110" rx="12" />
              <rect class="strap" x="54" y="544" width="400" height="10" />
              <text class="box-label" x="254" y="608" font-size="42">la copia</text>
            </g>
            <path class="arm-ink is-worker" d="M-54 -72Q-92 -58 -88 -26" />
            <path class="arm is-worker" d="M-54 -72Q-92 -58 -88 -26" />
            <circle class="worker-dark" cx="-88" cy="-22" r="11" />
            <path class="arm-ink is-worker" d="M58 -72Q100 -58 96 -26" />
            <path class="arm is-worker" d="M58 -72Q100 -58 96 -26" />
            <circle class="worker-dark" cx="96" cy="-22" r="11" />
          }
          @default {
            @if (pose() === 'lost') {
              <g class="arms arms-open">
                <path class="arm-ink is-worker" d="M-54 -68Q-70 -84 -94 -84" />
                <path class="arm is-worker" d="M-54 -68Q-70 -84 -94 -84" />
                <circle class="worker-dark" cx="-94" cy="-84" r="11" />
                <path class="arm-ink is-worker" d="M58 -68Q72 -86 98 -86" />
                <path class="arm is-worker" d="M58 -68Q72 -86 98 -86" />
                <circle class="worker-dark" cx="98" cy="-86" r="11" />
              </g>
            } @else {
              <path class="arm-ink is-worker" d="M-54 -72C-68 -62 -74 -44 -70 -26" />
              <path class="arm is-worker" d="M-54 -72C-68 -62 -74 -44 -70 -26" />
              <circle class="worker-dark" cx="-70" cy="-24" r="11" />
              <path class="arm-ink is-worker" d="M58 -72C72 -62 78 -44 74 -26" />
              <path class="arm is-worker" d="M58 -72C72 -62 78 -44 74 -26" />
              <circle class="worker-dark" cx="74" cy="-24" r="11" />
            }
            <ellipse class="worker-dark" cx="-36" cy="-12" rx="19" ry="17" />
            <ellipse class="sole" cx="-36" cy="-11" rx="10" ry="9" />
            <ellipse class="worker-dark" cx="40" cy="-12" rx="19" ry="17" />
            <ellipse class="sole" cx="40" cy="-11" rx="10" ry="9" />
          }
        }
      }
    </svg>
  `,
  styleUrl: './story-figure.component.scss',
})
export class StoryFigureComponent {
  readonly who = input.required<'main' | 'worker'>();
  readonly pose = input.required<MainPose | WorkerPose>();
  /** How much of the heap is out of the box, from 0 to 1. */
  readonly full = input(1);
  /** What the box says. */
  readonly label = input('miles de cositas');

  protected readonly pile = PILE;
  protected readonly heap = computed(() => PILE.slice(0, Math.round(PILE.length * this.full())));
  protected readonly box = computed(() => BOX[`${this.who()} ${this.pose()}`] ?? SITTING);
  protected readonly face = computed(() => FACES[this.pose() as MainPose]);
  /** Where the worker looks: at main, or down at what it has. */
  protected readonly looking = computed(() => {
    if (this.pose() === 'hold') return 'translate(-2 4)';
    return this.pose() === 'lost' ? 'translate(-3 5)' : 'translate(-5.5 -1)';
  });
  /** The label always fits in the box, whatever the number it has to say. */
  protected readonly boxFont = computed(() => Math.min(37, 620 / this.label().length));
}
