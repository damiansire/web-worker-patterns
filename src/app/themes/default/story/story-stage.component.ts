import { NgTemplateOutlet } from '@angular/common';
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
  input,
  signal,
  untracked,
  viewChild,
  viewChildren,
  ViewEncapsulation,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { createChoresWorker } from '../../../core/domain/workers/chores.factory';
import { firstOnes, sortFor } from '../../../core/domain/workers/chores.worker.logic';
import { createPhotoWorker } from '../../../core/domain/workers/photo.factory';
import { fixPhoto } from '../../../core/domain/workers/photo.worker.logic';
import { readStored, writeStored } from '../../../core/utils/safe-storage';
import { ThemeService } from '../../../theming/theme.service';
import { AskButton } from './ask-button.component';
import { LevelBars } from './level/level-bars.component';
import { LevelCode } from './level/level-code.component';
import { LevelCompositor } from './level/level-compositor.component';
import { LevelConfetti } from './level/level-confetti.component';
import { LevelFace } from './level/level-face.component';
import { whoActs } from './level/level.light';
import { LevelPage } from './level/level-page.component';
import { LevelSeal } from './level/level-seal.component';
import { LevelStar } from './level/level-star.component';
import { INSETS, placeOver, SidePlace, sidePlaceFor, View, viewFor } from './level/level.layout';
import { Choice, LevelPlay, Line, Speaker } from './level/level.play';
import { MARKS } from './level/level.marks';
import { LEVEL_SCRIPTS, playLevel, Way } from './level/level.scripts';
import { Piece, pieces } from './level/level.words';
import { photoBox } from './photo/photo.print';
import { createScene, Scene } from './scene/scene';
import { MAIN_AT } from './scene/scene.art';
import { Box } from './scene/scene.box';
import { cutLines, cutWidth } from './scene/scene.cut';
import { SetName, SETS } from './scene/scene.sets';
import { StoryProgress } from './story-progress.service';
import { StorySigns } from './story-signs.component';
import type { Mark } from './story.save';
import { createLevelAudio, LevelAudio, SOUND_KEY } from './story.audio';
import { Level, ScriptedScene } from './story.levels';
import { createTapRow } from './story.row';
import { LEVEL_THINGS, tells, ThingId } from './story.signs';
import { GOALS, countStars, StarId, starsTell } from './story.stars';
import { underList, waitsUnseen } from './story.wait';

/** What no sign should cover, if there is room for it somewhere else. */
const BETTER_SEEN =
  '.jh-crown, .jh-main-head, .jh-hat, .jh-worker-head, .jh-badge, .jh-plaque, ' +
  '.jh-print, .jh-lock, .jh-block-words, .jh-tray-front, .jh-card, .lv-compositor .him, ' +
  '.lv-page .top b, .lv-page .sheet, .lv-page .lamps, .lv-page .shows, ' +
  '.lv-page .taps :is(li:not(.goal), b), .lv-bars :is(.took b, .sum), .lv-seal .stamp';

/** On a phone, who else comes to these levels needs a place too. */
const CROWDED: Partial<Record<ScriptedScene, SetName>> = { fan: 'trio', counter: 'pair' };
/** Where main looks when the compositor talks: about there, in both views. */
const COMPOSITOR_AT = { x: 720, y: 480 };

/** The middle of something, on the screen. */
function middleOf(el: Element): [clientX: number, clientY: number] {
  const { left, top, width, height } = el.getBoundingClientRect();
  return [left + width / 2, top + height / 2];
}

/** Sorting is one single call: there is nowhere to stop in the middle of it. */
const LIST_BOX: Box = { words: ['ordenar', 'la lista'], locked: true };
/** How many names are shown of it, once it is sorted. */
const NAMES = 3;

/**
 * The screen of a level with a scene. What happens is written in its script
 * (`level/level.scripts.ts`) and played by `LevelPlay`; this component puts it on the screen:
 *  - the title with the three stars, and at hand a pause, the sound, the "?" and the code;
 *  - the stage, as wide as there is room: the scene, what is said next to whoever says it, "tu
 *    página" and the button for what you can do now;
 *  - under it, what each thread did in that round, as two bars;
 *  - the code, whole and still, whenever you ask for it. When the play is over main says where it is:
 *    nothing opens by itself. What was won stays in sight, as big as it was played: what was fixed,
 *    and a stamp with what is left of the level.
 *
 * Without encapsulation: the scene creates its SVG by code. Its styles hang from `.jh`, and the
 * ones of this screen from `.lv`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  selector: 'default-story-stage',
  imports: [
    AskButton,
    NgTemplateOutlet,
    RouterLink,
    LevelBars,
    LevelCode,
    LevelCompositor,
    LevelConfetti,
    LevelFace,
    LevelPage,
    LevelSeal,
    LevelStar,
    StorySigns,
  ],
  host: { '(document:keydown.escape)': 'escape()' },
  template: `
    <article
      #root
      class="lv"
      [attr.data-view]="view()"
      [attr.data-panel]="code() ? place() : null"
      [attr.data-talking]="talking()"
      [attr.data-scene]="scene()"
      [attr.data-lit]="lit()"
      [class.is-asking]="asking()"
      [class.is-paused]="play()?.paused()"
      [class.is-sealed]="seal()"
      [class.is-won]="seal()?.fresh"
    >
      <header class="lv-head pp-bar">
        <h1 class="lv-title">{{ level().title }}</h1>
        <button
          type="button"
          class="lv-stars"
          [class.is-cheering]="cheering()"
          [attr.aria-label]="'Tenés ' + starCount() + ' de 3 estrellas. Ver cómo se ganan'"
          [attr.aria-pressed]="asking() && asked() === 'stars'"
          (click)="askStars($event)"
        >
          @for (star of stars(); track star.id) {
            <default-level-star
              [on]="star.earned && !flying().has(star.id)"
              [class.is-new]="landed().has(star.id)"
              [style.--i]="$index"
            />
          }
        </button>
        <div class="lv-tools">
          <button
            type="button"
            class="pp-btn pp-btn--icon"
            [attr.aria-pressed]="stopped()"
            aria-label="Pausa"
            title="Pausa"
            (click)="togglePause()"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12" /></svg>
          </button>
          <button
            type="button"
            class="pp-btn pp-btn--icon"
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
          @if (view() === 'wide') {
            <ng-container [ngTemplateOutlet]="ask" />
          }
          <button
            #codeButton
            type="button"
            class="pp-btn lv-code-btn"
            [class.is-new]="codeIsNew()"
            [attr.aria-expanded]="code()"
            title="Código"
            (click)="toggleCode()"
          >
            <span>Código</span>
            <!-- On a phone, where the word doesn't fit. -->
            <ng-container [ngTemplateOutlet]="brackets" />
          </button>
        </div>
      </header>
      <ng-template #brackets>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8 6l-6 6 6 6M16 6l6 6-6 6" />
        </svg>
      </ng-template>
      <ng-template #ask>
        <default-ask-button
          class="lv-ask"
          [open]="asking()"
          [off]="play()?.iced() ?? false"
          (pressed)="toggleAsk($event)"
        />
      </ng-template>

      <div #set class="lv-set">
        <!-- The talk: what is said, next to whoever says it. -->
        <section
          class="lv-talk"
          aria-label="La charla"
          [attr.data-who]="line()?.who"
          [attr.inert]="behind()"
        >
          <p class="lv-sr" aria-live="polite">{{ spoken() }}</p>
          @if (before(); as text) {
            <p class="lv-before" aria-hidden="true">{{ text }}</p>
          }
          <div
            class="pp-bubble lv-bubble"
            [class.pp-bubble--violet]="line()?.who === 'worker'"
            [class.pp-bubble--ice]="line()?.who === 'note'"
            [class.is-back]="!asking() && play()?.before()?.who === 'note'"
          >
            <svg class="pp-bubble-tail lv-tail" viewBox="0 0 80 40" aria-hidden="true">
              <path d="M0 4L76 24L0 34" />
            </svg>
            @if (aside(); as who) {
              <default-level-face class="lv-who" [who]="who" />
            }
            @for (said of shown(); track said.line) {
              <p class="lv-line">
                @for (piece of said.pieces; track $index) {
                  @if (piece.meaning) {
                    <span class="lv-keep"
                      ><button
                        type="button"
                        class="lv-word"
                        [attr.aria-expanded]="word()?.text === piece.text"
                        (click)="explain(piece)"
                      >
                        {{ piece.text }}</button
                      >{{ piece.after }}</span
                    >
                  } @else if (piece.opens) {
                    <span class="lv-keep"
                      ><button
                        type="button"
                        class="lv-opens"
                        aria-label="Ver el código"
                        [disabled]="play()?.reading()"
                        (click)="openCode()"
                      >
                        <ng-container [ngTemplateOutlet]="brackets" />{{ piece.text }}</button
                      >{{ piece.after }}</span
                    >
                  } @else {
                    <span>{{ piece.text }}</span>
                  }
                }
              </p>
            }
            @if (!asking() && !word() && play()?.reading()) {
              <button type="button" class="lv-read" aria-label="Ya lo leí, seguir" (click)="skip()">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l9 7-9 7z" /></svg>
              </button>
            }
          </div>
        </section>

        <section class="pp-card lv-stage" aria-label="El escenario" [attr.inert]="behind()">
          <div class="jh lv-scene">
            <div class="jh-stage">
              <div #drawing class="jh-scene" aria-hidden="true"></div>
            </div>
          </div>
          @if (cheering()) {
            <default-level-confetti
              [paused]="play()?.paused() ?? false"
              (over)="cheering.set(false)"
            />
          }
          @if (scene() === 'fan') {
            <default-level-compositor
              class="lv-compositor"
              [out]="compositorIsOut()"
              [cranks]="play()?.cranks() ?? false"
              [talking]="talking() === 'compositor'"
              [class.is-paused]="play()?.paused()"
            />
          }
          <!-- With a finger or a mouse, main himself is touched. This is for the keyboard. -->
          <button #mainKey type="button" class="lv-main-key" (click)="touchMain($event)">
            Tocar a main
          </button>
          @if (view() === 'tall') {
            <ng-container [ngTemplateOutlet]="ask" />
          }
        </section>

        @if (seal(); as seal) {
          <default-level-seal
            class="lv-seal"
            [words]="seal.words"
            [falls]="seal.fresh && !calm"
            [paused]="play()?.paused() ?? false"
            (landed)="sealLands()"
          />
        }

        <default-level-page
          class="lv-page"
          [scene]="scene()"
          [iced]="play()?.iced() ?? false"
          [round]="rounds().at(-1) ?? null"
          [sheets]="play()?.sheets() ?? []"
          [ring]="play()?.ring() ?? null"
          [goal]="play()?.goal() ?? null"
          [picks]="picks()"
          [calm]="calm"
          [attr.inert]="asking() ? '' : behind()"
          (picked)="choose($event.choice, $event.event)"
          (touched)="touchPage($event)"
          (tick)="play()?.tick($event.lane, $event.at)"
        />

        <default-level-bars
          class="lv-bars"
          [rounds]="rounds()"
          [worker]="workerIsIn()"
          [last]="lastText()"
        />

        <!-- What you can do now: always in the same place. -->
        <div class="lv-actions" role="group" aria-label="Qué podés hacer" [attr.inert]="behind()">
          @if (asking()) {
            <button type="button" class="pp-btn pp-btn--pop lv-act" (click)="closeAsk()">
              Listo
            </button>
          } @else if (word(); as w) {
            <div class="pp-card lv-meaning">
              <p>
                <b>{{ w.text }}</b> {{ w.meaning }}
              </p>
              <button type="button" class="pp-btn" (click)="closeWord()">Listo</button>
            </div>
          } @else {
            @if (play()?.told()) {
              <a class="pp-btn pp-btn--pop lv-act" [routerLink]="nextLink()">{{ next().label }}</a>
            }
            @for (c of buttons(); track c.id) {
              <button
                type="button"
                class="pp-btn pp-btn--pop lv-act"
                [class.pp-btn--main]="c.who === 'main'"
                [class.pp-btn--worker]="c.who === 'worker' || c.who === 'other'"
                [class.is-compositor]="c.who === 'compositor'"
                [class.is-plain]="!c.who"
                (click)="choose(c, $event)"
              >
                @if (c.pieces) {
                  @let cut = cutInto(c.pieces);
                  <svg class="lv-cut" viewBox="-23 -33 46 36" aria-hidden="true">
                    <rect x="-21" y="-32" width="42" height="32" rx="4" />
                    <path [attr.d]="cut.lines" [attr.stroke-width]="cut.width" />
                  </svg>
                }
                @switch (c.icon) {
                  @case ('box') {
                    <i class="lv-box" aria-hidden="true"></i>
                  }
                  @case ('door') {
                    <i class="lv-door" aria-hidden="true"></i>
                  }
                  @case ('page') {
                    <i class="lv-window" aria-hidden="true"></i>
                  }
                  @case ('again') {
                    <svg class="lv-again" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M5 12a7 7 0 1 0 2.4-5.3M5 4v4.5h4.5" />
                    </svg>
                  }
                  @default {
                    @if (c.who; as who) {
                      <default-level-face [who]="who" />
                    }
                  }
                }
                {{ c.label }}
                @if (c.pieces) {
                  <span class="lv-sr">pedazos</span>
                }
                @if (c.star) {
                  <default-level-star />
                }
              </button>
            }
            @if (play()?.optional()) {
              <a class="pp-btn pp-btn--pop lv-act is-plain" [routerLink]="nextLink()">{{
                next().label
              }}</a>
            }
          }
        </div>

        @if (asking()) {
          <default-story-signs
            class="lv-signs"
            clear=".lv-bubble, .lv-actions, .lv-ask, .lv-head > *"
            [rather]="better"
            [things]="things()"
            [told]="signed()"
            [keys]="byKeys"
            (asked)="asked.set($event)"
            (closed)="closeAsk()"
          />
        }

        @if (stopped()) {
          <div class="lv-stopped" role="group" aria-labelledby="lv-stopped-title">
            <h2 id="lv-stopped-title">{{ away() ? '¿Seguimos?' : 'En pausa' }}</h2>
            <button type="button" class="pp-btn pp-btn--pop" (click)="play()?.resume()">
              Seguir
            </button>
            <button type="button" class="pp-btn" (click)="start('whole')">Empezar de nuevo</button>
          </div>
        }
      </div>

      @if (code()) {
        <aside #side class="pp-card lv-side" tabindex="-1">
          <header class="lv-side-head">
            <h2>Lo que pasó, en código</h2>
            @if (leftAbove()) {
              <button type="button" class="pp-btn" (click)="showCode(false)">
                Volver al nivel
              </button>
            } @else {
              <button
                type="button"
                class="pp-btn pp-btn--icon"
                aria-label="Cerrar"
                title="Cerrar"
                (click)="showCode(false)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            }
          </header>
          @if (leftAbove()) {
            <p>El nivel te espera donde lo dejaste.</p>
          }
          <default-level-code [scene]="scene()" />
          <!-- At its side, the one of the scene is in sight. -->
          @if (cleared() && place() === 'below') {
            <a class="pp-btn pp-btn--pop lv-act" [routerLink]="nextLink()">{{ next().label }}</a>
          }
        </aside>
      }
    </article>
  `,
  styleUrls: ['./scene/scene.scss', './level/level-layout.scss', './story-stage.component.scss'],
})
export class StoryStageComponent {
  readonly level = input.required<Level>();

  private readonly progress = inject(StoryProgress);
  private readonly injector = inject(Injector);
  protected readonly themeId = inject(ThemeService).activeId;
  private readonly rootEl = viewChild.required<ElementRef<HTMLElement>>('root');
  private readonly setEl = viewChild.required<ElementRef<HTMLElement>>('set');
  private readonly sceneEl = viewChild.required<ElementRef<HTMLElement>>('drawing');
  private readonly mainKeyEl = viewChild.required<ElementRef<HTMLElement>>('mainKey');
  private readonly codeEl = viewChild.required<ElementRef<HTMLElement>>('codeButton');
  private readonly sideEl = viewChild<ElementRef<HTMLElement>>('side');
  private readonly page = viewChild.required(LevelPage);
  private readonly compositor = viewChild(LevelCompositor);
  private readonly sealEl = viewChild(LevelSeal, { read: ElementRef<HTMLElement> });
  private readonly askButton = viewChild(AskButton);
  private readonly starEls = viewChildren(LevelStar, { read: ElementRef<HTMLElement> });

  protected readonly scene = computed(() => this.level().scene as ScriptedScene);
  /** This go at the level. Playing again is a new one. */
  protected readonly play = signal<LevelPlay | null>(null);
  protected readonly line = computed<Line | null>(() =>
    this.asking() ? { who: 'main', text: this.answer() } : (this.play()?.line() ?? null),
  );
  protected readonly before = computed(() =>
    this.asking() ? null : (this.play()?.before()?.text ?? null),
  );
  protected readonly rounds = computed(() => this.play()?.rounds() ?? []);
  /** How the level went the last time, before this go. */
  private readonly last = signal<Mark | null>(null);
  protected readonly lastText = computed(() => {
    const last = this.last();
    return last && MARKS[this.scene()].text(last.last);
  });
  /** The line cut in pieces. In an array, so that each new line comes in as a new paragraph. */
  protected readonly shown = computed(() => {
    const line = this.line();
    if (!line) return [];
    return [{ line, pieces: this.asking() ? [{ text: line.text } as Piece] : pieces(line.text) }];
  });
  /** The talk for a screen reader: who says it, and what. And what the stamp says, as it falls. */
  protected readonly spoken = computed(() => {
    const line = this.line();
    if (!line) return '';
    const said = line.who === 'note' ? line.text : `${line.who}: ${line.text}`;
    return line.besides ? `${said} ${line.besides}.` : said;
  });
  /** Who says it, if it isn't main. */
  protected readonly aside = computed(() => {
    const who = this.line()?.who;
    return who === 'worker' || who === 'compositor' ? who : null;
  });
  /** Whose mouth is moving. */
  protected readonly talking = signal<Speaker | null>(null);
  /** Who the light is on. */
  protected readonly lit = computed(() => whoActs(this.line(), this.play()?.rounds().at(-1)));
  protected readonly workerIsIn = computed(() => this.scene() === 'counter');
  protected readonly compositorIsOut = computed(() => this.play()?.compositor() === 'out');

  /** What can be answered: with a button, or by touching a thing of the page. */
  private readonly choices = computed(() => this.play()?.choices() ?? []);
  protected readonly buttons = computed(() => this.choices().filter((c) => !c.thing));
  protected readonly picks = computed(() => this.choices().filter((c) => c.thing));

  /** The word being explained: the talk waits for it. */
  protected readonly word = signal<Piece | null>(null);
  /** The code goes under the scene, that is not over yet: there is something to go back to. */
  protected readonly leftAbove = computed(() => this.place() === 'below' && !this.play()?.told());
  private readonly outOfSight = signal(false);
  private readonly covered = underList();
  /** It also waits when it can't be seen. Once it is over there is nothing to miss. */
  private readonly held = waitsUnseen(
    this.play,
    computed(() => this.covered() || (this.outOfSight() && !this.play()?.told())),
  );
  protected readonly stopped = computed(
    () => !!this.play()?.paused() && !this.word() && !this.asking() && !this.held(),
  );
  /** For what the pause covers: it can't be pressed. */
  protected readonly behind = computed(() => (this.stopped() ? '' : null));
  /** It stopped because the player left the tab. */
  protected readonly away = signal(false);
  private readonly hidden = signal(false);

  // ── The signs ──
  /** They are up: the level waits, and main tells about the last one that was touched. */
  protected readonly asking = signal(false);
  /** The stars of the title are a sign of their own. */
  protected readonly asked = signal<ThingId | 'stars' | null>(null);
  protected readonly signed = computed(() => {
    const asked = this.asked();
    return asked === 'stars' ? null : asked;
  });
  private readonly answer = computed(() =>
    this.asked() === 'stars' ? starsTell(this.stars()) : tells(this.signed()),
  );
  protected readonly things = computed(() => LEVEL_THINGS[this.scene()]);
  protected readonly better = BETTER_SEEN;
  protected byKeys = false;

  // ── The stars ──
  /** The ones won in this visit: they count even if the browser doesn't let us save. */
  private readonly won = signal<ReadonlySet<StarId>>(new Set());
  /** On their way to the title, and just arrived. */
  protected readonly flying = signal<ReadonlySet<StarId>>(new Set());
  protected readonly landed = signal<ReadonlySet<StarId>>(new Set());
  /** The level has just been won. */
  protected readonly cheering = signal(false);
  protected readonly seal = computed(() => this.play()?.seal() ?? null);
  protected readonly stars = computed(() =>
    (this.progress.starsOf(this.level()) ?? []).map((star) => ({
      ...star,
      earned: star.earned || this.won().has(star.id),
    })),
  );
  protected readonly starCount = computed(() => countStars(this.stars()));
  protected readonly cleared = computed(() => this.progress.isDone(this.level().id));
  protected readonly next = computed(() => this.progress.nextStep(this.level().id));
  protected readonly nextLink = computed(() => {
    const { id } = this.next();
    return id ? ['/t', this.themeId(), 'example', id] : ['/t', this.themeId()];
  });

  // ── The layout ──
  protected readonly view = signal<View>(viewFor(innerWidth, innerHeight));
  private readonly sceneSet = computed<SetName>(
    () => (this.view() === 'tall' && CROWDED[this.scene()]) || this.view(),
  );
  protected readonly place = signal<SidePlace>(sidePlaceFor(innerWidth, innerHeight));
  protected readonly code = signal(false);
  /** Main said where it is, and nobody has asked for it yet. */
  protected readonly codeIsNew = signal(false);
  /** It was opened once, in any go at this level: whoever did it knows where it is. */
  private sawCode = false;

  /** The cut of a box, on its button. */
  protected readonly cutInto = (pieces: number) => {
    const strips = { w: 42, h: 32, n: pieces };
    return { lines: cutLines(strips), width: cutWidth(strips, 2) };
  };

  /** Sound is off until someone asks for it, and then it is remembered. */
  protected readonly soundOn = signal(readStored(SOUND_KEY) === 'on');
  protected readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private stage?: Scene;
  private audio: LevelAudio | null = null;
  /** The last button was pressed with the keyboard: the focus follows the talk. */
  private byKeyboard = false;
  /** When the buttons there are came up. */
  private cameAt = 0;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const scene = createScene(this.sceneEl().nativeElement, this.calm, {
        // Nothing moves until you touch him: one thing at a time.
        juggles: 'touches',
        workerIn: this.workerIsIn(),
      });
      this.stage = scene;
      const set = this.setEl().nativeElement;
      scene.onView(() => placeOver(scene, set));
      scene.onTouch((touch) => this.play()?.onTouch(touch));
      scene.onCue((cue) => this.audio?.cue(cue));
      if (this.soundOn()) this.audio = this.newAudio();

      this.arrange(true);
      const resized = new ResizeObserver(() => this.arrange());
      resized.observe(this.rootEl().nativeElement);
      resized.observe(set);
      this.keepsThePlace(set);
      const inSight = new IntersectionObserver((seen) =>
        this.outOfSight.set(!seen[seen.length - 1].isIntersecting),
      );
      inSight.observe(set);
      // The page doesn't go on by itself with nobody watching.
      const onVisibility = () => {
        this.hidden.set(document.hidden);
        const play = this.play();
        if (!document.hidden || !play || play.idle) return;
        this.away.set(!play.paused() || this.away());
        play.pause();
      };
      document.addEventListener('visibilitychange', onVisibility);
      destroyRef.onDestroy(() => {
        resized.disconnect();
        inSight.disconnect();
        document.removeEventListener('visibilitychange', onVisibility);
      });
      this.start();
    });

    // Whoever talks moves their mouth for as long as the line takes to say.
    effect((onCleanup) => {
      const line = this.line();
      const quiet = !line || line.who === 'note' || this.calm;
      this.talking.set(quiet ? null : line.who);
      if (quiet) return;
      const timer = setTimeout(
        () => this.talking.set(null),
        Math.min(2400, 400 + line.text.length * 26),
      );
      onCleanup(() => clearTimeout(timer));
    });
    effect(() => {
      if (!this.play()?.paused()) untracked(() => this.away.set(false));
    });
    effect(() => this.hush());
    // What was fixed gets bigger as soon as the level is won. On a phone, it grows from how it was.
    effect(() => {
      if (!this.seal()?.fresh || this.calm || untracked(this.view) !== 'tall') return;
      const grow = untracked(this.page).grows();
      afterNextRender(grow, { injector: this.injector });
    });
    // Main shows where the code is until somebody opens it. Asked about something else, he tells that.
    effect(() => {
      const shows = this.codeIsNew() && !this.asking();
      const button = this.codeEl().nativeElement;
      this.stage?.point(shows ? this.stage.toScene(...middleOf(button)) : null);
    });
    // Main looks at whoever is under the page: he is at his feet.
    effect(() => {
      const at = this.line()?.who === 'compositor' ? COMPOSITOR_AT : null;
      this.stage?.look(at);
    });
    // With the keyboard, the focus goes to the new buttons: the one it was on is gone.
    effect(() => {
      if (this.play()?.choices().length || this.play()?.told()) {
        this.cameAt = performance.now();
        untracked(() => this.focusAnswer());
      }
    });

    destroyRef.onDestroy(() => {
      this.play()?.end();
      this.stage?.destroy();
      this.audio?.destroy();
    });
  }

  protected start(way: Way = 'missing'): void {
    const scene = this.stage;
    if (!scene) return;
    const page = this.page();
    const { id } = this.level();
    const last = this.progress.markOf(id);
    this.last.set(last);
    this.play()?.end();
    this.word.set(null);
    this.asking.set(false);
    this.cheering.set(false);
    this.codeIsNew.set(false);
    this.showCode(false); // nothing at the side while it is played
    scene.pause(false);
    scene.reset();
    page.reset();
    this.audio?.mood('main');
    const play = new LevelPlay({
      scene,
      page,
      box: (job) => (job === 'list' ? LIST_BOX : photoBox(job)),
      fix: (job) => fixPhoto(job),
      sort: (ms) => firstOnes(sortFor(ms), NAMES),
      newWorker: (job) => (job === 'list' ? createChoresWorker() : createPhotoWorker()),
      has: (star) => this.stars().some((s) => s.id === star && s.earned),
      win: (star) => this.win(star),
      mood: (mood) => this.audio?.mood(mood),
      musicCuts: () => this.audio?.cuts() ?? null,
      iceBreaks: () => this.audio?.cue({ kind: 'ice' }),
      hatchOpens: () => this.audio?.cue({ kind: 'hatch' }),
      cheer: () => this.cheer(),
      sawCode: () => this.sawCode,
      pointAtCode: () => this.codeIsNew.set(true),
      last,
      leaveMark: (mark) => this.progress.leaveMark(id, mark, way === 'encore'),
      restart: () => this.start('encore'),
    });
    this.play.set(play);
    void play.run((p) => playLevel(p, LEVEL_SCRIPTS[this.scene()](), way));
  }

  // ── What the player does ──
  protected choose(choice: Choice, event: MouseEvent): void {
    this.byKeyboard = event.detail === 0;
    const play = this.play();
    if (!play) return;
    this.audio?.cue({ kind: 'choose' });
    // Ready for the block: once main is busy, the focus can't move.
    if (this.byKeyboard) {
      if (this.scene() === 'queue') this.page().focusButton();
      else this.mainKeyEl().nativeElement.focus({ preventScroll: true });
    }
    play.choose(choice.id);
  }

  protected touchMain(event: MouseEvent): void {
    this.stage?.touch('main', event.timeStamp);
  }

  protected touchPage(event: MouseEvent): void {
    this.play()?.touch(event.timeStamp);
    this.stage?.attend(this.stage.toScene(...middleOf(event.target as Element)));
  }

  protected skip(): void {
    this.play()?.skip();
  }

  protected explain(piece: Piece): void {
    if (this.word()?.text === piece.text) {
      this.closeWord();
      return;
    }
    this.word.set(piece);
    // After the last line nothing runs, but there may be one more thing to say.
    if (!this.play()?.idle || this.play()?.reading()) this.play()?.pause();
  }

  protected closeWord(): void {
    this.word.set(null);
    this.play()?.resume();
  }

  protected togglePause(): void {
    const play = this.play();
    if (!play) return;
    // Read first: a word or the signs had it stopped too, and from there this goes to the pause.
    const stopped = this.stopped();
    this.word.set(null);
    this.asking.set(false);
    if (stopped) play.resume();
    else play.pause();
  }

  protected toggleAsk({ detail }: MouseEvent): void {
    if (this.asking()) this.closeAsk();
    else this.openAsk(null, !detail);
  }

  protected askStars({ detail }: MouseEvent): void {
    if (this.asking()) this.asked.set('stars');
    else this.openAsk('stars', !detail);
  }

  private openAsk(about: 'stars' | null, byKeys: boolean): void {
    const play = this.play();
    if (!play || play.iced()) return;
    this.word.set(null);
    if (this.place() === 'over') this.showCode(false); // it would be over half of them
    this.asked.set(about);
    this.byKeys = byKeys && !about;
    this.asking.set(true);
    play.pause();
  }

  protected closeAsk(): void {
    if (!this.asking()) return;
    this.askButton()?.takeBack('.lv-signs, .lv-act');
    this.asking.set(false);
    this.play()?.resume(true);
  }

  protected toggleSound(): void {
    const on = !this.soundOn();
    this.soundOn.set(on);
    writeStored(SOUND_KEY, on ? 'on' : 'off');
    if (on && !this.audio) this.audio = this.newAudio();
    this.audio?.setMuted(!on);
    this.hush();
  }

  /** Beside the scene, it takes room from it or gives it back. */
  protected showCode(on: boolean): void {
    if (on !== this.code() && this.place() === 'beside') this.stage?.travel();
    // The scene was left above.
    if (!on && this.code() && this.place() === 'below')
      this.rootEl().nativeElement.scrollIntoView();
    // Whoever was reading goes back to its button: the panel goes away with the focus in it.
    if (!on && this.sideEl()?.nativeElement.contains(document.activeElement))
      this.codeEl().nativeElement.focus({ preventScroll: true });
    this.code.set(on);
    if (!on) return;
    this.codeIsNew.set(false);
    this.sawCode = true;
  }

  protected toggleCode(): void {
    this.closeAsk();
    // Below the scene, the button takes you to it; at its side, it also puts it away.
    if (this.code() && this.place() !== 'below') this.showCode(false);
    else this.openCode();
  }

  /** Whoever asked for it goes to it. */
  protected openCode(): void {
    this.showCode(true);
    afterNextRender(
      () => {
        const side = this.sideEl()?.nativeElement;
        side?.focus({ preventScroll: true });
        if (this.place() === 'below') side?.scrollIntoView({ block: 'start' });
      },
      { injector: this.injector },
    );
  }

  protected escape(): void {
    // The one that closes the list isn't for what is under it.
    if (this.rootEl().nativeElement.closest('[inert]')) return;
    if (this.asking()) this.closeAsk();
    else if (this.word()) this.closeWord();
    else this.showCode(false);
  }

  // ── What the level does ──
  /** Where it is about what goes on without main, there is a drum that does. */
  private newAudio(): LevelAudio | null {
    return createLevelAudio({ drum: this.scene() === 'fan' });
  }

  /** The sound stops with the level, and when nobody is watching. */
  private hush(): void {
    // Read first: the effect has to depend on them although there is no audio yet.
    const quiet = !!this.play()?.paused() || this.hidden();
    this.audio?.hold(quiet);
  }

  /** It was won: everybody jumps, the stars of the title too, and for a moment it rains paper. */
  private cheer(): void {
    this.stage?.celebrate('all');
    if (this.calm) return;
    this.compositor()?.hop();
    this.cheering.set(true);
  }

  protected sealLands(): void {
    const stamp = this.sealEl()?.nativeElement.firstElementChild;
    if (stamp) this.stage?.thud(this.stage.toScene(...middleOf(stamp)));
  }

  /** Saves the star. It is born where it was won, and flies to its place in the title. */
  private win(star: StarId): void {
    const { id } = this.level();
    this.won.update((won) => new Set(won).add(star));
    if (star === 'knows') this.progress.completeChallenge(id);
    else this.progress.completePath(id, GOALS[this.scene()][star][0]);
    this.audio?.cue({ kind: 'win' });

    const i = this.stars().findIndex((s) => s.id === star);
    const target = this.starEls()[i]?.nativeElement as HTMLElement | undefined;
    if (!target || !this.stage || this.calm) {
      this.landed.update((stars) => new Set(stars).add(star));
      return;
    }
    this.flying.update((stars) => new Set(stars).add(star));
    // Over main's crown, or at its side if he jumps for it; the worker's, in his hands: over his
    // head is what he is saying.
    const his = star === 'fixed' && this.scene() !== 'queue';
    const [x0, over] = his
      ? [SETS[this.sceneSet()].worker, 70]
      : star === 'knows'
        ? [MAIN_AT.x + 118, 285]
        : [MAIN_AT.x, 260];
    const from = this.stage.toScreen(x0, MAIN_AT.y - over);
    const stage = this.sceneEl().nativeElement.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const ghost = target.cloneNode(true) as HTMLElement;
    ghost.classList.add('lv-flying');
    ghost.querySelector('path')?.classList.add('is-on');
    const set = this.setEl().nativeElement;
    const { left, top } = set.getBoundingClientRect();
    ghost.style.left = `${to.left - left}px`;
    ghost.style.top = `${to.top - top}px`;
    ghost.style.width = `${to.width}px`;
    set.append(ghost);
    const x = stage.left + from.x - to.left - to.width / 2;
    const y = stage.top + from.y - to.top - to.height / 2;
    ghost
      .animate(
        [
          { transform: `translate(${x}px, ${y}px) scale(0.3) rotate(-40deg)` },
          { transform: `translate(${x}px, ${y - 30}px) scale(3)`, offset: 0.3 },
          { transform: `translate(${x}px, ${y - 30}px) scale(3)`, offset: 0.5 },
          { transform: 'none' },
        ],
        { duration: 1300, easing: 'ease-in-out' },
      )
      .finished.catch(() => undefined)
      .then(() => {
        ghost.remove();
        this.flying.update((stars) => new Set([...stars].filter((s) => s !== star)));
        this.landed.update((stars) => new Set(stars).add(star));
      });
  }

  /** Everything where it fits, for the room there is. */
  private arrange(first = false): void {
    this.place.set(sidePlaceFor(this.rootEl().nativeElement.clientWidth, innerHeight));
    const view = viewFor(this.setEl().nativeElement.clientWidth, innerHeight);
    if (view === this.view() && !first) return;
    this.view.set(view);
    this.stage?.frame(INSETS[view], { set: this.sceneSet() });
  }

  /** The buttons come up where others were: whoever is still pressing there doesn't press them. */
  private keepsThePlace(set: HTMLElement): void {
    const row = createTapRow();
    set.addEventListener('pointerdown', (tap) => row.tap(tap), true);
    set.addEventListener(
      'click',
      (click) => {
        if (!click.detail) row.tap(click); // with the keyboard, it is all there is
        if (row.isFor(this.cameAt) || !(click.target as Element).closest('.lv-act')) return;
        click.preventDefault();
        click.stopPropagation();
      },
      true,
    );
  }

  private focusAnswer(): void {
    if (!this.byKeyboard) return;
    afterNextRender(
      () => {
        // From the body or from the whole screen, which takes the focus when it is entered; never
        // from something else that was being used.
        const here = document.activeElement;
        const set = this.setEl().nativeElement;
        if (here && !here.contains(set) && !set.contains(here)) return;
        set
          .querySelector<HTMLElement>('.thing.is-pick button, .lv-act')
          ?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }
}
