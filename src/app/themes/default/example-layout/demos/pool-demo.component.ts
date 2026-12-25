import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import {
  freeOnes,
  lineOf,
  openBox,
  Pile,
  stackOf,
  tookOf,
} from '../../../../core/domain/box-round';
import { WorkerPoolDemoService } from '../../../../core/services/worker-pool-demo.service';
import { everyFrame } from '../../../../core/utils/every-frame';
import { formatTime } from '../../../../core/utils/format-time';
import { DefaultButton } from '../../primitives/default-button.component';
import { LessonBar } from '../lesson-bar.component';
import { poolLine } from '../lesson-lines';
import { LessonStage, WorkerLook } from '../lesson-stage.service';
import { PoolLanes } from './pool-lanes.component';
import { PoolYard } from './pool-yard.component';

/**
 * Heavy ones and light ones, and from outside they look the same. In this order, whoever gives
 * them out evenly (1, 2, 3, 4 and again, or two by two) gives two heavy ones to the same worker;
 * from the line, everybody ends at once. They are always the same: with luck, or knowing them, it
 * can be as good as the line.
 */
const WEIGHTS = [5, 1, 5, 1, 5, 5, 1, 1];
const UNIT_MS = 320;
const TEAM = 4;
/** What two heavy ones take: the scale of the strips, while nothing takes longer. */
const LONG_MS = 10 * UNIT_MS * 1.1;
/** What a box takes to get to its place. */
const MOVE_MS = 280;

type Way = 'hand' | 'line';
const WAYS: { way: Way; name: string }[] = [
  { way: 'hand', name: 'A mano' },
  { way: 'line', name: 'La fila' },
];

/** Lesson 10: eight closed boxes for four workers, given out by hand and taken from the line. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-pool-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton, LessonBar, PoolLanes, PoolYard],
  template: `
    @if (svc.error(); as error) {
      <p class="pp-callout e-foot e-danger" role="alert">Un worker falló: {{ error }}</p>
    }
    <default-pool-yard
      [pile]="pile()"
      [workers]="TEAM"
      [seen]="seen()"
      [canGive]="canGive()"
      (given)="give($event)"
    />
    <div class="e-runs e-runs--short">
      @for (way of ways; track way.way) {
        <default-button variant="worker" [disabled]="going() !== null" (pressed)="play(way.way)">{{
          way.name
        }}</default-button>
        <default-lesson-bar [value]="null" [full]="full()" [text]="timeOf(way.way)">
          <default-pool-lanes
            [pile]="pileOf(way.way)"
            [workers]="TEAM"
            [full]="full()"
            [now]="now()"
          />
        </default-lesson-bar>
      }
    </div>
  `,
  styles: `
    @use '../small' as *;

    default-lesson-bar {
      --bar-tall: var(--e-tall);
    }
    @include lying {
      default-lesson-bar {
        --bar-tall: 32px;
      }
    }
  `,
})
export class PoolDemo {
  protected readonly svc = inject(WorkerPoolDemoService);
  private readonly example = inject(ExampleLayoutController).example;
  private readonly yard = viewChild.required(PoolYard);

  protected readonly TEAM = TEAM;
  protected readonly ways = WAYS;
  /** Which of the two is in the yard. */
  private readonly way = signal<Way>('hand');
  /** The boxes are getting to their places: the workers start when they are there. */
  private readonly moving = signal(false);
  /** The round that is going on, from what starts it. */
  protected readonly going = computed(() =>
    this.moving() ? this.way() : (this.svc.running() as Way | null),
  );
  /** What a round took stays on screen until somebody asks for another one. */
  protected readonly canGive = computed(
    () => this.going() === null && this.way() === 'hand' && lineOf(this.pile()).length > 0,
  );
  /** They were opened in another round: now it is known which ones are heavy. */
  protected readonly seen = signal(false);
  protected readonly pile = computed(() => this.pileOf(this.way()));
  protected readonly now = signal(0);
  protected readonly full = computed(() =>
    Math.max(
      LONG_MS,
      ...[this.now(), this.took('hand'), this.took('line')].map((ms) => ms! * 1.04),
    ),
  );
  private timer = 0;

  constructor() {
    this.svc.lay('hand', WEIGHTS);
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.timer);
      this.svc.reset();
    });

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    effect((onCleanup) => {
      if (this.svc.running() === null || still) return;
      onCleanup(everyFrame(() => this.now.set(this.svc.time())));
    });

    inject(LessonStage).play({
      line: () => {
        const hand = this.pileOf('hand');
        const free = freeOnes(hand, TEAM);
        const [first] = free;
        return poolLine({
          running: this.going(),
          seen: this.seen(),
          free:
            this.svc.running() === 'hand' && first
              ? { worker: first, none: !stackOf(hand, first).length }
              : null,
          hand: this.took('hand') === null ? null : { last: free.at(-1)!, even: isEven(hand) },
          line: this.took('line'),
        });
      },
      done: () => this.took('hand') !== null && this.took('line') !== null,
      workers: () => Array.from({ length: TEAM }, (_, i) => this.lookOf(i + 1)),
      crowd: true,
      touch: () => (this.canGive() ? (n) => this.give(n) : null),
    });
  }

  /** The next one is for that worker. With the last one given, they start. */
  protected give(n: number): void {
    if (!this.canGive()) return;
    this.svc.give('hand', n);
    if (!lineOf(this.pile()).length) {
      this.start((example) => this.svc.workByHand(example, 'hand', UNIT_MS));
    }
  }

  protected play(way: Way): void {
    this.lay(way);
    if (way === 'line') {
      this.start((example) => this.svc.workFromLine(example, 'line', TEAM, UNIT_MS));
    } else {
      this.yard().beckon();
    }
  }

  protected pileOf(way: Way): Pile {
    return this.svc.rounds().get(way) ?? [];
  }
  protected timeOf(way: Way): string {
    const ms = this.svc.running() === way ? this.now() : this.took(way);
    return ms ? formatTime(ms) : '';
  }

  private took(way: Way): number | null {
    return tookOf(this.pileOf(way));
  }

  /** All of them back in the line. */
  private lay(way: Way): void {
    if (this.took('hand') !== null || this.took('line') !== null) this.seen.set(true);
    this.way.set(way);
    this.svc.lay(way, WEIGHTS);
  }

  private start(work: (example: NonNullable<ReturnType<typeof this.example>>) => void): void {
    this.moving.set(true);
    this.now.set(0);
    this.timer = setTimeout(() => {
      this.moving.set(false);
      const example = this.example();
      if (example) work(example);
    }, MOVE_MS);
  }

  private lookOf(n: number): WorkerLook {
    const pile = this.pile();
    const box = openBox(pile, n);
    if (box) return { n, mood: 'busy', holds: box.weight > 1 ? 'heavy' : 'light' };
    if (this.svc.running() === 'hand') return { n, mood: 'waiting' };
    if (tookOf(pile) === null) return { n, mood: 'idle' };
    if (this.way() === 'line' || isEven(pile)) return { n, mood: 'glad' };
    return { n, mood: freeOnes(pile, TEAM).at(-1) === n ? 'spent' : 'waiting' };
  }
}

/** Everybody got the same amount of work, though nobody could see it. */
function isEven(pile: Pile): boolean {
  const loads = Array.from({ length: TEAM }, (_, i) =>
    stackOf(pile, i + 1).reduce((sum, { weight }) => sum + weight, 0),
  );
  return new Set(loads).size === 1;
}
