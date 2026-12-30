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
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { createPileWorker } from '../../../core/domain/workers/pile';
import {
  COPY_LIMIT_MS,
  copyPile,
  LittleThing,
  lotsFor,
  makeLot,
} from '../../../core/domain/workers/pile.worker.logic';
import { ThemeService } from '../../../theming/theme.service';
import { StoryBuildComponent } from './story-build.component';
import { MainPose, StoryFigureComponent, WorkerPose } from './story-figure.component';
import { howMany, seconds } from './story.finale';

/** What is on stage: main copying his pile, what he asks afterwards, and the five strips. */
type Act = 'pile' | 'why' | 'build';

/** The lesson that answers why the page blocked although the worker did the job. */
const ANSWER_ID = '07-transferable-objects';
/** The file that whoever builds a worker takes home. It is in `public/`. */
const TAKE_HOME = 'mi-primer-worker.html';
/** How long main gathers his pile: time to look around and touch the page while it answers. */
const GATHER_MS = 2200;

const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));

/**
 * What comes after the last level, for whoever wants more. One more thing: main hands thousands of
 * little things to the worker and the page blocks all the same, for real, because copying them is
 * his job. And, from there or from the list, five strips of paper to build a worker that works.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-story-finale',
  imports: [RouterLink, StoryBuildComponent, StoryFigureComponent],
  template: `
    <section #stage class="fi" tabindex="-1" aria-labelledby="fi-title">
      <div class="fi-light" aria-hidden="true"></div>

      @if (act() === 'build') {
        @defer (on immediate) {
          <default-story-build
            class="fi-build"
            titleId="fi-title"
            [file]="takeHome"
            (back)="leaveStrips()"
          />
        }
      } @else {
        <h1 id="fi-title" class="fi-hidden">Una cosa más</h1>
        <p class="fi-hidden" aria-live="polite">{{ status() }}</p>

        <div class="fi-set">
          @if (act() === 'why') {
            <p class="pp-bubble fi-says fi-why">
              Si la hace él, ¿por qué me trabé?
              <svg class="pp-bubble-tail fi-tail" viewBox="0 0 34 36" aria-hidden="true">
                <path d="M3 -3L17 33L31 -3" />
              </svg>
            </p>
          }
          <div class="fi-window">
            <p class="fi-bar"><i></i><i></i><i></i> tu página</p>
            <div class="fi-page" [class.pp-iced]="iced()">
              <button
                type="button"
                class="pp-btn pp-btn--pop fi-tap"
                (click)="taps.set(taps() + 1)"
              >
                {{ taps() ? '¡Hola!' : 'Tocame' }}
              </button>
              <div class="fi-track"><div #ball class="fi-ball"></div></div>
              <p class="fi-note">{{ note() }}</p>
            </div>
          </div>
          <default-story-figure
            class="fi-main"
            who="main"
            data-main
            [pose]="mainPose()"
            [full]="gathered()"
            [label]="boxLabel()"
          />
          <default-story-figure class="fi-worker" who="worker" [pose]="workerPose()" />
        </div>

        <footer class="fi-go">
          @if (act() === 'why') {
            <a
              class="pp-btn pp-btn--pop fi-btn"
              [routerLink]="['/t', themeId(), 'example', answerId]"
            >
              Averiguar
            </a>
            <button
              type="button"
              class="pp-btn pp-btn--pop fi-btn fi-btn--plain"
              (click)="show('build')"
            >
              Armalo vos
              <small>tu primer worker</small>
            </button>
          }
        </footer>
      }
    </section>
  `,
  styleUrl: './story-finale.component.scss',
})
export class StoryFinaleComponent {
  /** It opens with the strips. */
  readonly building = input(false);

  protected readonly themeId = inject(ThemeService).activeId;
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  protected readonly answerId = ANSWER_ID;
  protected readonly takeHome = TAKE_HOME;
  private readonly isPhone = !matchMedia('(pointer: fine)').matches;

  protected readonly act = linkedSignal<Act>(() => (this.building() ? 'build' : 'pile'));

  // ── Una cosa más ──
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly ball = viewChild<ElementRef<HTMLElement>>('ball');
  protected readonly taps = signal(0);
  protected readonly iced = signal(false);
  protected readonly gathered = signal(0);
  protected readonly boxLabel = signal('miles de cositas');
  protected readonly arrived = signal(false);
  /** How long the page was stuck while main copied, in ms. */
  private readonly stuckMs = signal(0);
  protected readonly mainPose = computed<MainPose>(() =>
    this.act() === 'why' ? 'wonder' : 'copy',
  );
  protected readonly workerPose = computed<WorkerPose>(() => (this.arrived() ? 'hold' : 'wait'));
  protected readonly note = computed(() =>
    this.stuckMs() ? `No contestó por ${seconds(this.stuckMs())}.` : '',
  );
  protected readonly status = computed(() =>
    this.act() === 'why' ? this.note() : 'Main junta miles de cositas para dárselas al worker.',
  );
  private gone = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.gone = true));
    afterNextRender(() => {
      if (!this.building()) void this.oneMoreThing();
    });
  }

  protected show(act: Act): void {
    this.act.set(act);
    // The button that had the focus is gone: from here, the next one is on the new screen.
    const stage = this.stage().nativeElement;
    stage.focus({ preventScroll: true });
    // On a low phone the button was further down: what comes now is seen from its start.
    afterNextRender(() => stage.closest('main')?.scrollTo(0, 0), { injector: this.injector });
  }

  /** Back to what main was asking or, for whoever came straight to the strips, to the start. */
  protected leaveStrips(): void {
    if (this.building()) {
      void this.router.navigate(['/t', this.themeId()]);
      return;
    }
    this.show('why');
    this.showWays();
  }

  /** The ways on come under it all: on a low phone, out of sight. */
  private showWays(): void {
    const { nativeElement } = this.stage();
    afterNextRender(
      () => nativeElement.querySelector('.fi-go a')?.scrollIntoView({ block: 'nearest' }),
      { injector: this.injector },
    );
  }

  private async oneMoreThing(): Promise<void> {
    void this.roll();
    const worker = createPileWorker();
    try {
      const lots = await this.gather();
      if (this.gone) return;

      // The ice has to be on screen before the page blocks: afterwards nobody can draw it.
      this.iced.set(true);
      await frame();
      await frame();
      const arrival = new Promise<void>((done) => (worker.onmessage = () => done()));
      const copy = copyPile(lots, COPY_LIMIT_MS, (pile) => worker.postMessage(pile));
      lots.length = 0;
      this.iced.set(false);
      this.stuckMs.set(copy.ms);
      this.boxLabel.set(`${howMany(copy.things)}${copy.things < 1e6 ? '' : ' de'} cositas`);
      await arrival;
      this.arrived.set(true);
      await frame();
      this.act.set('why');
      this.showWays();
    } finally {
      worker.terminate();
    }
  }

  /**
   * Main gathers the pile a little on each frame, so the page keeps answering meanwhile: the
   * only thing that will block it is the copy.
   */
  private async gather(): Promise<LittleThing[][]> {
    const { deviceMemory } = navigator as Navigator & { deviceMemory?: number };
    const total = lotsFor(deviceMemory, this.isPhone);
    const lots: LittleThing[][] = [];
    const start = performance.now();
    for (let part = 0; part < 1 && !this.gone;) {
      await frame();
      const now = performance.now();
      part = Math.min(1, (now - start) / GATHER_MS);
      while (lots.length < total * part && performance.now() - now < 6) lots.push(makeLot());
      if (lots.length < total * part) part = Math.min(part, 0.99);
      this.gathered.set(lots.length / total);
    }
    return lots;
  }

  /** The ball of the page is moved by main, frame by frame: if he is busy, it stands still. */
  private async roll(): Promise<void> {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const start = performance.now();
    while (!this.gone) {
      const at = (1 - Math.cos((performance.now() - start) / 420)) / 2;
      this.ball()?.nativeElement.style.setProperty('--at', at.toFixed(3));
      await frame();
    }
  }
}
