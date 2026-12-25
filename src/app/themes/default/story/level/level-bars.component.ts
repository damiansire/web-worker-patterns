import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  signal,
  untracked,
} from '@angular/core';
import { lanesOf, LaneView, Round, roundText, spanOf, waitText } from '../story.taps';
import { LevelFace } from './level-face.component';

/**
 * What main and the worker did in the last round, one thick bar each: the box they had, for as
 * long as they had it, and your touches on main's. On main's the box comes with ice: meanwhile
 * the page didn't answer. If another worker had it, there is one more bar. When it is over one
 * phrase says it, and the round before stays in grey.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-level-bars',
  imports: [LevelFace],
  template: `
    <div class="lanes" aria-hidden="true">
      @for (lane of lanes(); track lane.lane) {
        <div class="lane" [attr.data-lane]="lane.lane">
          <default-level-face [who]="lane.lane" />
          <div class="track" [class.is-off]="lane.lane === 'worker' && !workerIn()">
            @for (job of lane.jobs; track $index) {
              <span
                class="job"
                [class.is-piece]="inPieces()"
                [style.left.%]="job.left"
                [style.width.%]="job.width"
              ></span>
            }
            @if (lane.took; as took) {
              <span
                class="took"
                [class.is-out]="took.out"
                [style.left.%]="took.left + (took.out ? took.width : 0)"
                [style.width.%]="took.out ? null : took.width"
              >
                <i class="box"></i><b>{{ took.text }}</b>
              </span>
            }
            @for (left of lane.ticks; track $index) {
              <i class="tick" [style.left.%]="left"></i>
            }
            @for (tap of lane.taps; track tap.n) {
              <b class="tap" [style.left.%]="tap.left">{{ tap.n }}</b>
            }
          </div>
        </div>
      }
    </div>
    <p class="sum">
      <b>{{ text() }}</b>
      @if (before(); as text) {
        <span class="whole">antes: {{ text }}</span>
      } @else if (last(); as text) {
        <span class="last">la vez pasada: {{ text }}</span>
      }
      @if (waitBefore(); as text) {
        <span class="short">antes: {{ text }}</span>
      }
    </p>
  `,
  styleUrl: './level-bars.component.scss',
})
export class LevelBars {
  /** The rounds of this go: the last one is drawn. */
  readonly rounds = input.required<readonly Round[]>();
  /** The worker is in the room, even if he isn't doing the box. */
  readonly worker = input(false);
  /** How it went the last time the level was played: it is there until there is a round before. */
  readonly last = input<string | null>(null);

  private readonly round = computed(() => this.rounds().at(-1) ?? null);
  protected readonly inPieces = computed(() => !!this.round()?.pieces);
  /** A bar is still growing. */
  private readonly going = computed(
    () => this.round()?.jobs.some((job) => job.to === null) ?? false,
  );
  private readonly now = signal(0);

  protected readonly lanes = computed((): LaneView[] => {
    const round = this.round();
    if (!round || !(round.jobs.length || round.ticks)) {
      return (['main', 'worker'] as const).map((lane) => ({
        lane,
        jobs: [],
        took: null,
        taps: [],
        ticks: [],
      }));
    }
    // The same scale for this round and the one before: what is longer looks longer.
    return lanesOf(round, spanOf(this.rounds().slice(-2), this.now()), this.now());
  });
  protected readonly workerIn = computed(
    () => this.worker() || !!this.round()?.jobs.some((job) => job.lane === 'worker'),
  );
  protected readonly text = computed(() => {
    const round = this.round();
    if (!round || round.jobs.length < (round.pieces ?? 1) || this.going()) return '';
    return roundText(round);
  });
  protected readonly before = computed(() => {
    const before = this.rounds().at(-2);
    return before ? roundText(before) : '';
  });
  /** The same on a phone, where the phrase doesn't fit. */
  protected readonly waitBefore = computed(() => {
    const before = this.rounds().at(-2);
    return before ? waitText(before) : '';
  });

  constructor() {
    effect((onCleanup) => {
      if (!this.going()) return;
      const rested = untracked(this.round)?.rested ?? 0;
      let frame = 0;
      const step = () => {
        this.now.set(performance.now() - rested);
        frame = requestAnimationFrame(step);
      };
      step();
      onCleanup(() => cancelAnimationFrame(frame));
    });
  }
}
