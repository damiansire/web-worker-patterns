import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { PAGE_CODE, runFirstWorker, WORKER_CODE } from '../../../core/domain/workers/first-worker';
import { MainPose, StoryFigureComponent } from './story-figure.component';
import {
  dealStrips,
  DOUBLE_CLICK,
  FILE_NAME,
  isNext,
  LET_US_SEE,
  NOT_HERE,
  rowsOf,
  Strip,
  StripId,
  STRIPS,
  TAKEN,
  TAKEN_ON_A_PHONE,
  WHAT_TO_DO,
} from './story.build';
import { seconds } from './story.finale';
import { createPace } from './story.pace';

/** How long what each strip does takes to be seen, before main says what is missing. */
const ACT_MS: Record<StripId, number> = {
  create: 500,
  send: 850,
  throw: 1500,
  answer: 850,
  show: 500,
};
/** The dice that are seen each time that the worker throws. */
const DICE = 5;
/** The spots of the six faces of a die. Each one is a line that goes nowhere: a dot. */
const SPOTS = [
  'M0 0h0',
  'M-5 -5h0M5 5h0',
  'M-5 -5h0M0 0h0M5 5h0',
  'M-5 -5h0M5 -5h0M-5 5h0M5 5h0',
  'M-5 -5h0M5 -5h0M0 0h0M-5 5h0M5 5h0',
  'M-5 -6h0M5 -6h0M-5 0h0M5 0h0M-5 6h0M5 6h0',
];
/** Tries in a row that were too soon before the right strip is lit. */
const LOST = 2;
/** How each loose strip lies on the pile: degrees, and how far to the side in `em`. */
const LOOSE: readonly (readonly [number, number])[] = [
  [-1.1, 0.3],
  [0.8, -0.4],
  [-0.6, 0.5],
  [1.2, -0.2],
  [-0.9, 0.4],
];

/**
 * An extra of the end, for whoever wants it: five strips of paper that, in their order, are a
 * worker. Each one that is placed happens in the room, so what is missing shows: the worker sits
 * and waits. With the five of them it runs for real, and it is the file that you take home.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-story-build',
  imports: [StoryFigureComponent],
  template: `
    <div class="bu" [class.is-home]="home()">
      <h1 [id]="titleId()" class="bu-title">Armá tu primer worker</h1>
      <button
        type="button"
        class="pp-btn pp-btn--pop bu-back"
        aria-label="Volver al final"
        (click)="back.emit()"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5L7.5 12L14.5 19" /></svg>
      </button>

      <div class="bu-says" aria-live="polite">
        @if (says(); as line) {
          <p class="pp-bubble">
            {{ line }}
            <svg class="pp-bubble-tail" viewBox="0 0 34 36" aria-hidden="true">
              <path d="M3 -3L17 33L31 -3" />
            </svg>
          </p>
        }
      </div>

      <default-story-figure class="bu-main" who="main" data-main [pose]="face()" />
      <default-story-figure
        class="bu-worker"
        who="worker"
        [pose]="lost() ? 'lost' : 'sit'"
        [class.is-missing]="!placed()"
        [class.is-new]="placed() === 1"
        [class.is-busy]="throwing()"
        [class.is-glad]="sixes() !== null"
      />
      <!-- What goes from one to the other. -->
      <div class="bu-lane" aria-hidden="true">
        @if (placed() === 2) {
          <div class="bu-trip"><div class="bu-letter"></div></div>
        }
        <div class="bu-dice">
          @for (die of dice(); track die) {
            <svg class="bu-die" viewBox="-12 -12 24 24" [style.--i]="$index">
              <rect x="-10.6" y="-10.6" width="21.2" height="21.2" rx="4.6" />
              <path [attr.d]="die.spots" />
            </svg>
          }
        </div>
        @if (placed() >= 4) {
          <div class="bu-trip bu-trip--back">
            @if (sixes(); as inARow) {
              <p class="bu-letter bu-answer">
                {{ inARow }}
                <svg class="bu-die" viewBox="-12 -12 24 24">
                  <rect x="-10.6" y="-10.6" width="21.2" height="21.2" rx="4.6" />
                  <path [attr.d]="six" />
                </svg>
              </p>
            } @else {
              <div class="bu-letter is-worker"></div>
            }
          </div>
        }
      </div>

      @if (home()) {
        <div class="bu-home">
          <div class="bu-folder">
            <div class="bu-lines">
              <p class="bu-line"><b>1</b>Son dos archivos.</p>
              <p class="bu-line"><b>2</b>Van en la misma carpeta.</p>
            </div>
            <div class="bu-sheets">
              <figure class="bu-sheet">
                <figcaption>{{ files.page }}</figcaption>
                <pre>{{ pageCode }}
<i>function mostrar(seises) {{ '{…}' }}</i></pre>
              </figure>
              <figure class="bu-sheet is-worker">
                <figcaption>{{ files.worker }}</figcaption>
                <pre>{{ workerCode }}
<i>function tirar(veces) {{ '{…}' }}</i></pre>
              </figure>
            </div>
          </div>
          <p class="bu-line">
            <b>3</b><span>Se abren con un servidor. Si tenés Node: <code>npx serve</code></span>
          </p>
        </div>
        <footer class="bu-go">
          <a
            #take
            class="pp-btn pp-btn--pop bu-btn"
            [href]="file()"
            [download]="file()"
            (click)="takeIt()"
          >
            Llevármelo
            <small>anda con doble clic</small>
          </a>
          <button
            type="button"
            class="pp-btn pp-btn--pop bu-btn bu-btn--plain"
            (click)="back.emit()"
          >
            Volver al final
          </button>
        </footer>
      } @else {
        <div class="bu-strips" role="group" aria-label="Las cinco tiras">
          @for (strip of deal; track strip.id) {
            <button
              #button
              type="button"
              class="bu-strip"
              [class.is-worker]="strip.file === 'worker'"
              [class.is-placed]="isPlaced(strip)"
              [class.is-lit]="isLit(strip)"
              [attr.aria-disabled]="isPlaced(strip) || null"
              [style.--row]="rows().indexOf(strip)"
              [style.--tilt.deg]="loose[$index][0]"
              [style.--aside.em]="loose[$index][1]"
              (click)="touch(strip, button)"
            >
              <span class="bu-n">{{ isPlaced(strip) ? order.indexOf(strip) + 1 : '' }}</span>
              <span class="bu-does">{{ strip.does }}</span>
              <code class="bu-code">{{ strip.code }}</code>
            </button>
          }
        </div>
      }
    </div>
  `,
  styleUrl: './story-build.component.scss',
})
export class StoryBuildComponent {
  /** The file that is taken home. It is in `public/`. */
  readonly file = input.required<string>();
  /** The name of its title, for whoever has it inside. */
  readonly titleId = input.required<string>();
  readonly back = output<void>();
  readonly taken = output<void>();

  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly take = viewChild<ElementRef<HTMLElement>>('take');

  protected readonly order = STRIPS;
  protected readonly files = FILE_NAME;
  protected readonly pageCode = PAGE_CODE;
  protected readonly workerCode = WORKER_CODE;
  protected readonly six = SPOTS[5];
  protected readonly loose = LOOSE;
  protected readonly deal = dealStrips(Math.random);

  /** How many are in their place. */
  protected readonly placed = signal(0);
  protected readonly rows = computed(() => rowsOf(this.deal, this.placed()));
  protected readonly says = signal(WHAT_TO_DO);
  /** How main looks: it goes with what he says. */
  protected readonly face = signal<MainPose>('sit');
  /** The worker has a message, and nobody told it what to do with it. */
  protected readonly lost = computed(() => this.placed() === 2 && this.says() !== '');
  protected readonly throwing = signal(false);
  /** The dice in front of the worker. They are new ones each time, so they fly again. */
  protected readonly dice = signal<readonly { spots: string }[]>([]);
  /** How many in a row, for real. */
  protected readonly sixes = signal<number | null>(null);
  /** The second part: which files they are, where they go and how they are opened. */
  protected readonly home = signal(false);
  private readonly tooSoon = signal(0);

  private readonly pace = createPace();
  /** Grows with each strip: whatever the one before left halfway stops there. */
  private turn = 0;
  private stopWorker = () => {};

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.pace.stop();
      this.stopWorker();
    });
  }

  protected isPlaced(strip: Strip): boolean {
    return STRIPS.indexOf(strip) < this.placed();
  }

  protected isLit(strip: Strip): boolean {
    return this.tooSoon() >= LOST && isNext(strip, this.placed());
  }

  protected touch(strip: Strip, button: HTMLElement): void {
    if (this.isPlaced(strip)) return;
    if (isNext(strip, this.placed())) {
      void this.place(strip);
      return;
    }
    this.turn++;
    this.throwing.set(false);
    this.tooSoon.update((n) => n + 1);
    this.say(strip.early, 'doubt');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    button.animate(
      { translate: ['0', '-0.5em', '0.45em', '-0.3em', '0.2em', '0'] },
      { duration: 380, easing: 'ease-out' },
    );
  }

  private async place(strip: Strip): Promise<void> {
    const turn = ++this.turn;
    this.placed.update((n) => n + 1);
    this.tooSoon.set(0);
    this.say('', 'watch');
    if (strip.id === 'throw') this.throwDice();
    // The worker picks them up: they are about to be thrown for real.
    if (strip.id === 'show') this.dice.set([]);
    await this.pace.wait(ACT_MS[strip.id]);
    if (turn !== this.turn) return;
    this.throwing.set(false);
    if (strip.then) this.say(strip.then, strip.face);
    else await this.run(strip.face);
  }

  private say(line: string, face: MainPose): void {
    this.says.set(line);
    this.face.set(face);
  }

  private throwDice(): void {
    this.throwing.set(true);
    this.dice.set(
      Array.from({ length: DICE }, () => ({ spots: SPOTS[Math.floor(Math.random() * 6)] })),
    );
  }

  /** The five are in their place: that very text runs, in a worker of its own. */
  private async run(face: MainPose): Promise<void> {
    this.say(LET_US_SEE, 'watch');
    this.throwDice();
    const { answer, stop } = runFirstWorker();
    this.stopWorker = stop;
    let line = NOT_HERE;
    try {
      // The answer waits for the dice that are seen to fall.
      const [{ sixes, ms }] = await Promise.all([answer, this.pace.wait(ACT_MS.throw)]);
      this.sixes.set(sixes);
      line = `¡Anda! Sacó ${sixes} seises seguidos en ${seconds(ms)}.`;
    } catch {
      // The browser doesn't allow it: nobody throws, and the file works the same.
      this.dice.set([]);
      face = 'sorry';
    }
    this.throwing.set(false);
    this.say(line, face);
    await this.pace.read(line);
    const wasHere = this.host.contains(document.activeElement);
    this.home.set(true);
    this.say(DOUBLE_CLICK, 'watch');
    if (!wasHere) return;
    afterNextRender(() => this.take()?.nativeElement.focus({ preventScroll: true }), {
      injector: this.injector,
    });
  }

  protected takeIt(): void {
    this.taken.emit();
    this.say(matchMedia('(pointer: fine)').matches ? TAKEN : TAKEN_ON_A_PHONE, 'sit');
  }
}
