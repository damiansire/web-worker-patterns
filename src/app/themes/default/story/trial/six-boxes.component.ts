import { Location, NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { afterNextPaint } from '../../../../core/domain/thread-demo';
import { ThemeService } from '../../../../theming/theme.service';
import type { View } from '../level/level.layout';
import { LevelFace } from '../level/level-face.component';
import { StoryHand } from '../story-hand.component';
import { StoryProgress } from '../story-progress.service';
import { createLevelAudio, LevelAudio, SOUND_KEY } from '../story.audio';
import { farewell } from '../story.finale';
import { SIX_ID } from '../story.levels';
import { ONE_MORE_ID } from '../story.next-step';
import { underList, waitsUnseen } from '../story.wait';
import { SixArtComponent } from './six-art.component';
import { SixPageComponent } from './six-page.component';
import { bestFor, Given, Place, PLACES, wellPlaced } from './six.deal';
import { sixViewFor } from './six.layout';
import { Line, SixPlay } from './six.play';
import { SixStage } from './six.stage';
import { BOX_WORDS, BUSY_NOTE, record, results, TO } from './six.words';
import { SixWorks } from './six.works';

const readSound = () => {
  try {
    return localStorage.getItem(SOUND_KEY) === 'on';
  } catch {
    return false;
  }
};

/**
 * "Seis cajas", the last level, on a screen of its own: six jobs come down one at a time, and the player
 * drags each one (or taps it, and then the place) to whoever should do it. Not encapsulated: the
 * scenes draw their SVG by code and their styles hang from `.jh`; the ones of this screen, from
 * `.six`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  selector: 'default-six-boxes',
  imports: [LevelFace, NgTemplateOutlet, RouterLink, SixArtComponent, SixPageComponent, StoryHand],
  host: {
    '(document:keydown.escape)': 'unpick()',
    '(document:keydown)': 'play.stir()',
    '(document:visibilitychange)': 'hush()',
  },
  template: `
    <article
      class="six"
      [attr.data-view]="view()"
      [attr.data-phase]="play.phase()"
      [attr.data-talking]="talking()"
      [class.is-picking]="picking()"
      [class.is-choosing]="choosing()"
      [class.is-hinting]="hinting()"
      [class.is-sorry]="play.line()?.sorry"
    >
      <header class="six-top pp-bar">
        <h1 class="six-title">Seis cajas</h1>
        <ol class="six-pips" aria-label="Las cajas de esta vuelta">
          @for (pip of pips(); track pip.job.id) {
            <li
              [class.is-here]="pip.here"
              [class.is-done]="!!pip.by"
              [attr.data-by]="pip.by"
              [attr.aria-label]="words[pip.job.kind]"
            >
              @if (pip.seen) {
                <default-six-art [job]="pip.job" />
              }
            </li>
          }
        </ol>
        <button
          type="button"
          class="pp-btn pp-btn--icon six-sound"
          [attr.aria-pressed]="soundOn()"
          aria-label="Música y sonidos"
          [title]="soundOn() ? 'Silenciar' : 'Activar el sonido'"
          (click)="toggleSound()"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9h4l5-4v14l-5-4H4z" />
            @if (soundOn()) {
              <path d="M16 9.5a3.5 3.5 0 0 1 0 5M18.5 7a7 7 0 0 1 0 10" />
            } @else {
              <path d="M16.5 9.5l5 5M21.5 9.5l-5 5" />
            }
          </svg>
        </button>
      </header>

      <div #body class="six-body" (pointerdown)="touched($event)">
        <div class="six-page" (pointerdown)="touchPage($event)">
          <default-six-page
            #page
            [jobs]="play.jobs()"
            [filled]="play.filled()"
            [called]="called()"
            [total]="play.total()"
            [first]="play.first()"
            [iced]="play.stuck()"
            [ready]="play.phase() === 'ready'"
            [flights]="flights()"
            (pressed)="play.press()"
          />
          @if (play.stuck()) {
            <p class="pp-bubble pp-bubble--ice six-note">{{ busyNote }}</p>
          }
        </div>

        <div class="six-talk" aria-live="polite" [attr.data-who]="play.line()?.who ?? 'main'">
          @if (play.line(); as line) {
            <p class="pp-bubble six-says" [class.pp-bubble--violet]="line.who === 'worker'">
              {{ line.text }}
              <svg class="pp-bubble-tail six-tail" viewBox="0 0 34 36" aria-hidden="true">
                <path d="M3 -3L17 33L31 -3" />
              </svg>
            </p>
          }
        </div>

        <div #stage class="six-stage">
          <div class="jh six-room six-room--main">
            <div class="jh-stage"><div #mainRoom class="jh-scene" aria-hidden="true"></div></div>
          </div>
          <div class="jh six-room six-room--worker">
            <div class="jh-stage"><div #workerRoom class="jh-scene" aria-hidden="true"></div></div>
          </div>
          <svg #back class="jh six-back" aria-hidden="true"></svg>

          <button
            #box
            type="button"
            class="six-box"
            [class.is-held]="held()"
            [class.is-picked]="picked()"
            [attr.aria-pressed]="picked()"
            [attr.aria-disabled]="!choosing() || null"
            [attr.aria-label]="boxLabel()"
            (pointerdown)="grab($event)"
            (pointermove)="move($event)"
            (pointerup)="drop($event)"
            (pointercancel)="drop($event, true)"
            (lostpointercapture)="drop($event, true)"
            (click)="pickWithKeys($event)"
            (contextmenu)="$event.preventDefault()"
          >
            <svg class="jh" aria-hidden="true"><g></g></svg>
          </button>

          @for (place of places; track place) {
            <button
              type="button"
              class="six-place"
              [attr.data-place]="place"
              [class.is-over]="over() === place"
              [attr.aria-label]="placeWords[place]"
              (click)="choose(place, $event)"
            >
              @if (place === 'scissors' || place === 'trash') {
                <default-six-art [tool]="place" />
                @if (place === 'trash') {
                  <span class="six-label">basura</span>
                } @else {
                  <span class="six-label">en pedazos</span>
                  <!-- Where the long one would end up under the bin. -->
                  <span class="six-label six-label--short">cortar</span>
                }
              }
            </button>
          }
          <button
            type="button"
            class="six-mouth-btn"
            tabindex="-1"
            aria-hidden="true"
            (click)="choose('worker', $event)"
          ></button>

          <svg #front class="jh six-front" aria-hidden="true"></svg>
          @if (hinting()) {
            <default-story-hand class="six-hand" />
          }

          @if (play.phase() === 'over') {
            <section class="six-board" aria-label="Cómo te fue">
              <p class="six-well">
                <b>{{ results().well }}</b> a la primera
              </p>
              <p class="six-stuck" [class.is-good]="!play.score().stuckMs">{{ results().stuck }}</p>
              @if (record(); as best) {
                <p class="six-best" [class.is-new]="best.isNew">
                  @if (best.isNew) {
                    <svg viewBox="-12 -12 24 24" aria-hidden="true">
                      <path
                        d="M0 -10.4L3 -4L10.1 -3.2L4.900 1.600L6.200 8.600L0 5.100L-6.200 8.600L-4.900 1.600L-10.100 -3.200L-3 -4Z"
                      />
                    </svg>
                  }
                  {{ best.text }}
                </p>
              }
              <ol class="six-given">
                @for (one of given(); track one.job.id) {
                  <li>
                    <button
                      type="button"
                      class="six-one"
                      [class.is-told]="told() === one.job.id"
                      [attr.data-by]="one.places[0]"
                      [attr.aria-label]="howItWent(one)"
                      (click)="play.ask(one)"
                    >
                      <default-six-art [job]="one.job" />
                      <span class="six-by">
                        <ng-container
                          [ngTemplateOutlet]="who"
                          [ngTemplateOutletContext]="{ $implicit: one.places[0] }"
                        />
                        @if (isWell(one)) {
                          <svg class="six-tick" viewBox="0 0 20 20">
                            <path d="M4 10.500L8.500 15L16 5.500" />
                          </svg>
                        } @else {
                          <svg class="six-to" viewBox="0 0 20 20">
                            <path d="M3 10H16M11 5L16 10L11 15" />
                          </svg>
                          <ng-container
                            [ngTemplateOutlet]="who"
                            [ngTemplateOutletContext]="{ $implicit: best(one) }"
                          />
                        }
                      </span>
                    </button>
                  </li>
                }
              </ol>
              <p class="six-go">
                <button #again type="button" class="pp-btn pp-btn--pop" (click)="newRound()">
                  Otra vuelta
                </button>
                <a
                  class="pp-btn pp-btn--pop six-next"
                  [routerLink]="['/t', themeId(), 'example', next().id]"
                  >{{ next().label }}</a
                >
              </p>
            </section>
          }
        </div>
        @if (toPress(); as at) {
          <default-story-hand
            class="six-hand is-pressing"
            gesture="tap"
            [style.--at]="at.x + 'px'"
            [style.top.px]="at.y"
          />
        }
      </div>
    </article>

    <ng-template #who let-place>
      @if (place === 'main' || place === 'worker') {
        <default-level-face [who]="place" />
      } @else {
        <default-six-art class="six-tool" [tool]="place" />
      }
    </ng-template>
  `,
  styleUrls: [
    '../scene/scene.scss',
    './six.art.scss',
    './six.board.scss',
    './six-boxes.component.scss',
  ],
})
export class SixBoxesComponent {
  protected readonly themeId = inject(ThemeService).activeId;
  private readonly progress = inject(StoryProgress);
  private readonly injector = inject(Injector);
  /** They came through the small door of the home, that says so. */
  private readonly dared = !!(inject(Location).getState() as { dared?: boolean } | null)?.dared;

  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');
  private readonly stageEl = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly mainRoom = viewChild.required<ElementRef<HTMLElement>>('mainRoom');
  private readonly workerRoom = viewChild.required<ElementRef<HTMLElement>>('workerRoom');
  private readonly boxEl = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly back = viewChild.required<ElementRef<SVGSVGElement>>('back');
  private readonly front = viewChild.required<ElementRef<SVGSVGElement>>('front');
  private readonly again = viewChild<ElementRef<HTMLElement>>('again');
  private readonly page = viewChild.required<SixPageComponent>('page');

  protected readonly words = BOX_WORDS;
  protected readonly busyNote = BUSY_NOTE;
  protected readonly places = PLACES;
  protected readonly placeWords: Readonly<Record<Place, string>> = {
    main: 'Dársela a main',
    worker: 'Mandársela al worker',
    scissors: 'Cortarla en pedazos, para que main la haga de a poco',
    trash: 'Tirarla a la basura',
  };

  // ── Who works, who moves and who tells ──
  protected readonly works = new SixWorks({
    newPhoto: (slot, size) => this.page().newPhoto(slot, size),
    sky: () => this.page().sky(),
    addStars: (stars) => this.page().addStars(stars),
  });
  private readonly stage = new SixStage();
  protected readonly play = new SixPlay(this.stage, this.works, {
    leaveRound: (round) => this.progress.leaveRound(round),
    farewell: () => farewell(this.progress.tally(), this.progress.levelsDone()),
  });

  protected readonly view = signal<View>(sixViewFor(innerWidth, innerHeight));
  /** In the hand of the player, and where it would fall. */
  protected readonly held = signal(false);
  protected readonly over = signal<Place | null>(null);
  /** Chosen with a tap: the next tap says where. */
  protected readonly picked = signal(false);
  private byKeyboard = false;
  /** The tab is behind another one. */
  private readonly hidden = signal(document.hidden);
  /** Nobody grabbed a box yet: a hand shows how. */
  private readonly learned = signal(false);

  protected readonly choosing = computed(() => this.play.phase() === 'choose');
  protected readonly picking = computed(() => this.held() || this.picked());
  protected readonly hinting = computed(
    () => this.choosing() && !this.learned() && !this.picking(),
  );
  /** The party: each one is another flight. */
  protected readonly flights = signal(0);
  /** Where the button of the page is, in px, once it waits to be pressed: a hand shows it. */
  protected readonly toPress = signal<{ x: number; y: number } | null>(null);
  protected readonly called = computed(() => {
    const phase = this.play.phase();
    return phase === 'coming' || phase === 'choose' ? (this.play.job()?.slot ?? null) : null;
  });
  protected readonly boxLabel = computed(() => {
    const job = this.play.job();
    if (!job) return 'Todavía no hay una caja';
    const again = job.again ? ' La página ya la tiene hecha.' : '';
    return `Caja: ${BOX_WORDS[job.kind]}.${again} Elegila, y después a quién dársela.`;
  });
  protected readonly pips = computed(() => {
    const given = new Map(this.play.given().map((g) => [g.job.id, g.places.at(-1)]));
    const here = this.play.job();
    const jobs = this.play.jobs();
    const last = Math.max(here?.id ?? -1, ...given.keys());
    return jobs.map((job) => ({
      job,
      here: job === here,
      by: given.get(job.id) ?? null,
      seen: job.id <= last || !here,
    }));
  });
  protected readonly results = computed(() => results(this.play.score()));
  /** Whoever came straight here has the other levels to play before one more thing. */
  protected readonly next = computed(() =>
    this.progress.levelsDone()
      ? { id: ONE_MORE_ID, label: 'Una cosa más…' }
      : this.progress.nextStep(SIX_ID),
  );
  protected readonly record = computed(() => record(this.play.score(), this.play.best()));
  /** In the order they came down, not in the one they were finished. */
  protected readonly given = computed(() =>
    [...this.play.given()].sort((a, b) => a.job.id - b.job.id),
  );
  protected readonly isWell = wellPlaced;
  /** The box main is talking about, once the round is over. */
  protected readonly told = computed(() => this.play.line()?.about ?? null);
  protected readonly talking = signal<Line['who'] | null>(null);

  // ── Sound: off until somebody asks for it, and then it is remembered ──
  protected readonly soundOn = signal(readSound());
  private audio: LevelAudio | null = null;
  /** The worker has a box: his part joins the music. */
  private readonly loaded = signal(false);
  private readonly mood = computed(() => {
    if (this.play.phase() === 'over' && this.play.score().well) return 'won';
    return this.loaded() ? 'worker' : 'main';
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // With nobody watching, what main says waits, and so do the numbers after the party.
    const covered = underList();
    waitsUnseen(
      signal(this.play),
      computed(() => covered() || this.hidden()),
    );
    effect(() => {
      if (this.play.phase() === 'over' && this.byKeyboard) {
        afterNextRender(() => this.again()?.nativeElement.focus(), { injector: this.injector });
      }
    });
    effect(() => this.audio?.mood(this.mood()));
    effect(() => {
      const ready = this.play.phase() === 'ready';
      afterNextRender(
        () => {
          this.findButton(ready);
          if (ready && this.byKeyboard) this.page().focusButton();
        },
        { injector: this.injector },
      );
    });
    // His eyes go to the box he is talking about.
    effect(() => {
      const told = this.told() !== null;
      afterNextRender(
        () => {
          const { nativeElement } = this.stageEl();
          this.stage.lookAt(told ? nativeElement.querySelector('.is-told') : null);
        },
        { injector: this.injector },
      );
    });
    // Whoever talks moves their mouth for as long as the line takes to say.
    effect((onCleanup) => {
      const line = calm ? null : this.play.line();
      this.talking.set(line?.who ?? null);
      if (!line) return;
      const timer = setTimeout(
        () => this.talking.set(null),
        Math.min(2400, 400 + line.text.length * 26),
      );
      onCleanup(() => clearTimeout(timer));
    });

    afterNextRender(() => {
      const stage = this.stageEl().nativeElement;
      const tools = stage.querySelectorAll<HTMLElement>('.six-place default-six-art');
      this.stage.mount(
        {
          body: this.body().nativeElement,
          stage,
          mainRoom: this.mainRoom().nativeElement,
          workerRoom: this.workerRoom().nativeElement,
          box: this.boxEl().nativeElement,
          tools: { scissors: tools[0], trash: tools[1] },
          back: this.back().nativeElement,
          front: this.front().nativeElement,
          page: {
            rect: () => this.page().rect(),
            rectOf: (slot) => this.page().rectOf(slot),
          },
        },
        calm,
        this.view(),
      );
      this.stage.onCue((cue) => {
        this.audio?.cue(cue);
        if (cue.kind === 'catch') this.loaded.set(true);
        else if (cue.kind === 'deliver' || cue.kind === 'fumble') this.loaded.set(false);
      });
      this.stage.onCheer = () => this.flights.update((n) => n + 1);
      if (this.soundOn()) this.startAudio();
      const resize = new ResizeObserver(() => {
        this.view.set(sixViewFor(innerWidth, innerHeight));
        afterNextRender(
          () => {
            this.stage.arrange(this.view());
            this.findButton(!!this.toPress());
          },
          { injector: this.injector },
        );
      });
      resize.observe(stage);
      this.works.start();
      void this.play.start(1, this.dared);
      afterNextPaint(() => {
        if (!destroyRef.destroyed) this.stage.openOther();
      });
      destroyRef.onDestroy(() => {
        resize.disconnect();
        this.play.stop();
        this.works.destroy();
        this.stage.destroy();
        this.audio?.destroy();
      });
    });
  }

  // ── The box: dragged, or a tap on where it goes ──
  protected grab(event: PointerEvent): void {
    if (!this.choosing() || !this.stage.grab(event)) return;
    this.byKeyboard = false;
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
  }

  protected move(event: PointerEvent): void {
    const place = this.stage.move(event);
    if (place === undefined) return;
    this.held.set(true);
    this.picked.set(false);
    this.learned.set(true);
    this.over.set(place);
  }

  protected drop(event: PointerEvent, cancelled = false): void {
    const where = this.stage.drop(event, cancelled);
    this.held.set(false);
    this.over.set(null);
    if (where === 'tap') this.picked.update((on) => !on);
    else if (where) this.send(where);
  }

  /** The keyboard and the screen readers don't press: they click. */
  protected pickWithKeys(event: MouseEvent): void {
    if (event.detail || !this.choosing()) return;
    this.byKeyboard = true;
    this.picked.set(true);
    this.learned.set(true);
    this.stageEl().nativeElement.querySelector<HTMLElement>('.six-place')?.focus();
  }

  protected unpick(): void {
    if (!this.picked()) return;
    this.picked.set(false);
    if (this.byKeyboard) this.boxEl().nativeElement.focus();
  }

  /** There is one box in the air and one question: touching a place already answers it. */
  protected choose(place: Place, event: MouseEvent): void {
    if (this.choosing()) this.send(place);
    else if (place === 'main' || place === 'worker') this.stage.poke(place, event.timeStamp);
  }

  private send(place: Place): void {
    this.picked.set(false);
    this.learned.set(true);
    this.audio?.cue({ kind: 'choose' });
    this.play.give(place);
    if (this.byKeyboard) this.boxEl().nativeElement.focus();
  }

  protected touched(event: PointerEvent): void {
    this.works.noteTouch(event);
    this.play.stir();
  }

  /** Its corner, so that what it says can be read. */
  private findButton(ready: boolean): void {
    if (!ready) {
      this.toPress.set(null);
      return;
    }
    const { left, top } = this.body().nativeElement.getBoundingClientRect();
    const { right, bottom, width, height } = this.page().rectOf('button');
    this.toPress.set({ x: right - width * 0.07 - left, y: bottom - height * 0.14 - top });
  }

  protected touchPage(event: PointerEvent): void {
    if ((event.target as Element).closest('button') && this.play.phase() === 'ready') return;
    this.stage.attend(event);
  }

  protected newRound(): void {
    this.flights.set(0);
    void this.play.start(this.play.round() + 1);
    if (this.byKeyboard) this.boxEl().nativeElement.focus();
  }

  protected best(given: Given): Place {
    return bestFor(given.job)[0];
  }

  protected howItWent(one: Given): string {
    const went = `${BOX_WORDS[one.job.kind]}, ${TO[one.places[0]]}`;
    return wellPlaced(one) ? `${went}: bien` : `${went}. Mejor, ${TO[this.best(one)]}`;
  }

  private startAudio(): void {
    this.audio = createLevelAudio({ drum: false });
    this.audio?.mood(this.mood());
  }

  /** Nobody is watching: the music waits. */
  protected hush(): void {
    this.hidden.set(document.hidden);
    this.audio?.hold(document.hidden);
  }

  protected toggleSound(): void {
    const on = !this.soundOn();
    this.soundOn.set(on);
    try {
      localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
    } catch {
      // Without storage it is only remembered here.
    }
    if (on && !this.audio) this.startAudio();
    this.audio?.setMuted(!on);
  }
}
