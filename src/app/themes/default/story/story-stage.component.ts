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
import { LevelBars } from './level/level-bars.component';
import { LevelCode } from './level/level-code.component';
import { LevelCompositor } from './level/level-compositor.component';
import { LevelFace } from './level/level-face.component';
import { LevelHelp } from './level/level-help.component';
import { whoActs } from './level/level.light';
import { LevelPage } from './level/level-page.component';
import { LevelStar } from './level/level-star.component';
import { INSETS, placeOver, SidePlace, sidePlaceFor, View, viewFor } from './level/level.layout';
import { Choice, LevelPlay, Speaker } from './level/level.play';
import { MARKS } from './level/level.marks';
import { LEVEL_SCRIPTS, playLevel, Way } from './level/level.scripts';
import { Piece, pieces } from './level/level.words';
import { photoBox } from './photo/photo.print';
import { createScene, Scene } from './scene/scene';
import { MAIN_AT } from './scene/scene.art';
import { Box } from './scene/scene.box';
import { cutLines, cutWidth } from './scene/scene.cut';
import { SETS } from './scene/scene.sets';
import { StoryProgress } from './story-progress.service';
import type { Mark } from './story.save';
import { createLevelAudio, LevelAudio, SOUND_KEY } from './story.audio';
import { Level, ScriptedScene } from './story.levels';
import { GOALS, countStars, StarId } from './story.stars';

/** Where main looks when the compositor talks: about there, in both views. */
const COMPOSITOR_AT = { x: 720, y: 480 };

/** Sorting is one single call: there is nowhere to stop in the middle of it. */
const LIST_BOX: Box = { words: ['ordenar', 'la lista'], locked: true };
/** How many names are shown of it, once it is sorted. */
const NAMES = 3;

/**
 * The screen of a level with a scene. What happens is written in its script
 * (`level/level.scripts.ts`) and played by `LevelPlay`; this component puts it on the screen:
 *  - the title with the three stars, and at hand a pause, the sound, the help and the code;
 *  - the stage, as wide as there is room: the scene, what is said next to whoever says it, "tu
 *    página" and the button for what you can do now;
 *  - under it, what each thread did in that round, as two bars;
 *  - the code, whole and still, when the play is over (or whenever you ask for it).
 *
 * Without encapsulation: the scene creates its SVG by code. Its styles hang from `.jh`, and the
 * ones of this screen from `.lv`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  selector: 'default-story-stage',
  imports: [
    RouterLink,
    LevelBars,
    LevelCode,
    LevelCompositor,
    LevelFace,
    LevelHelp,
    LevelPage,
    LevelStar,
  ],
  host: { '(document:keydown.escape)': 'escape()' },
  template: `
    <article
      #root
      class="lv"
      [attr.data-view]="view()"
      [attr.data-panel]="panel() ? place() : null"
      [attr.data-talking]="talking()"
      [attr.data-scene]="scene()"
      [attr.data-lit]="lit()"
    >
      <header class="lv-head">
        <h1 class="lv-title">{{ level().title }}</h1>
        <button
          type="button"
          class="lv-stars"
          [attr.aria-label]="'Tenés ' + starCount() + ' de 3 estrellas. Ver cómo se ganan'"
          [attr.aria-expanded]="panel() === 'help'"
          (click)="open('help')"
        >
          @for (star of stars(); track star.id) {
            <default-level-star
              [on]="star.earned && !flying().has(star.id)"
              [class.is-new]="landed().has(star.id)"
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
            class="pp-btn pp-btn--icon lv-roomy"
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
          <button
            type="button"
            class="pp-btn pp-btn--icon lv-roomy"
            [attr.aria-expanded]="panel() === 'help'"
            aria-label="Qué es cada cosa"
            title="Qué es cada cosa"
            (click)="open('help')"
          >
            <b aria-hidden="true">?</b>
          </button>
          <button
            type="button"
            class="pp-btn lv-code-btn"
            [class.is-new]="codeIsNew()"
            [attr.aria-expanded]="panel() === 'code'"
            (click)="open('code')"
          >
            Código
          </button>
        </div>
      </header>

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
            [class.is-back]="play()?.before()?.who === 'note'"
          >
            <svg class="pp-bubble-tail lv-tail" viewBox="0 0 80 40" aria-hidden="true">
              <path d="M0 4L76 24L0 34" />
            </svg>
            @if (line()?.who === 'compositor') {
              <default-level-face class="lv-who" who="compositor" />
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
                  } @else {
                    <span>{{ piece.text }}</span>
                  }
                }
              </p>
            }
            @if (play()?.reading()) {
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
        </section>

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
          [attr.inert]="behind()"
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
          @if (word(); as w) {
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

        @if (stopped()) {
          <div class="lv-stopped" role="group" aria-labelledby="lv-stopped-title">
            <h2 id="lv-stopped-title">{{ away() ? '¿Seguimos?' : 'En pausa' }}</h2>
            <button type="button" class="pp-btn pp-btn--pop" (click)="play()?.resume()">
              Seguir
            </button>
            <button type="button" class="pp-btn" (click)="start('whole')">Empezar de nuevo</button>
            <!-- On a phone these two don't fit next to the title. -->
            <button type="button" class="pp-btn lv-tight" (click)="toggleSound()">
              {{ soundOn() ? 'Silenciar' : 'Activar el sonido' }}
            </button>
            <button type="button" class="pp-btn lv-tight" (click)="open('help')">
              Qué es cada cosa
            </button>
          </div>
        }
      </div>

      @if (panel(); as what) {
        <aside #side class="pp-card lv-side" tabindex="-1" [attr.data-what]="what">
          <header class="lv-side-head">
            <h2>{{ what === 'code' ? 'Lo que pasó, en código' : 'Ayuda' }}</h2>
            <button
              type="button"
              class="pp-btn pp-btn--icon"
              aria-label="Cerrar"
              title="Cerrar"
              (click)="show(null)"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </header>
          @if (what === 'code') {
            <default-level-code [scene]="scene()" />
            @if (cleared()) {
              <a class="pp-btn pp-btn--pop lv-act" [routerLink]="nextLink()">{{ next().label }}</a>
            }
          } @else {
            <default-level-help [scene]="scene()" [stars]="stars()" />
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
  private readonly sideEl = viewChild<ElementRef<HTMLElement>>('side');
  private readonly page = viewChild.required(LevelPage);
  private readonly starEls = viewChildren(LevelStar, { read: ElementRef<HTMLElement> });

  protected readonly scene = computed(() => this.level().scene as ScriptedScene);
  /** This go at the level. Playing again is a new one. */
  protected readonly play = signal<LevelPlay | null>(null);
  protected readonly line = computed(() => this.play()?.line() ?? null);
  protected readonly before = computed(() => this.play()?.before()?.text ?? null);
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
    return line ? [{ line, pieces: pieces(line.text) }] : [];
  });
  /** The talk for a screen reader: who says it, and what. */
  protected readonly spoken = computed(() => {
    const line = this.line();
    return line ? (line.who === 'note' ? line.text : `${line.who}: ${line.text}`) : '';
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
  protected readonly stopped = computed(() => !!this.play()?.paused() && !this.word());
  /** For what the pause covers: it can't be pressed. */
  protected readonly behind = computed(() => (this.stopped() ? '' : null));
  /** It stopped because the player left the tab. */
  protected readonly away = signal(false);
  private readonly hidden = signal(false);

  // ── The stars ──
  /** The ones won in this visit: they count even if the browser doesn't let us save. */
  private readonly won = signal<ReadonlySet<StarId>>(new Set());
  /** On their way to the title, and just arrived. */
  protected readonly flying = signal<ReadonlySet<StarId>>(new Set());
  protected readonly landed = signal<ReadonlySet<StarId>>(new Set());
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
  protected readonly place = signal<SidePlace>(sidePlaceFor(innerWidth, innerHeight));
  protected readonly panel = signal<'code' | 'help' | null>(null);
  /** The code has just come in. */
  protected readonly codeIsNew = signal(false);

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
    // Main looks at whoever is under the page: he is at his feet.
    effect(() => {
      const at = this.line()?.who === 'compositor' ? COMPOSITOR_AT : null;
      this.stage?.look(at);
    });
    // With the keyboard, the focus goes to the new buttons: the one it was on is gone.
    effect(() => {
      if (this.play()?.choices().length || this.play()?.told()) {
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
    this.show(null); // nothing at the side while it is played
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
      showCode: () => this.showCode(),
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
    const { left, top, width, height } = (event.target as Element).getBoundingClientRect();
    this.stage?.attend(this.stage.toScene(left + width / 2, top + height / 2));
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
    if (!this.play()?.idle) this.play()?.pause();
  }

  protected closeWord(): void {
    this.word.set(null);
    this.play()?.resume();
  }

  protected togglePause(): void {
    const play = this.play();
    if (!play) return;
    this.word.set(null);
    if (play.paused()) play.resume();
    else play.pause();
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
  protected show(what: 'code' | 'help' | null): void {
    if (!what !== !this.panel() && this.place() === 'beside') this.stage?.travel();
    this.panel.set(what);
  }

  protected open(what: 'code' | 'help'): void {
    this.codeIsNew.set(false);
    const isOpen = this.panel() === what;
    // Below the scene, the button takes you to it; at its side, it also puts it away.
    if (isOpen && (this.place() !== 'below' || what === 'help')) {
      this.show(null);
      return;
    }
    this.show(what);
    afterNextRender(
      () => {
        const side = this.sideEl()?.nativeElement;
        side?.focus({ preventScroll: true });
        if (this.place() === 'below' && what === 'code') side?.scrollIntoView({ block: 'start' });
      },
      { injector: this.injector },
    );
  }

  protected escape(): void {
    if (this.word()) this.closeWord();
    else this.show(null);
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

  private showCode(): void {
    if (this.panel()) return;
    this.show('code');
    this.codeIsNew.set(true);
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
      ? [SETS[this.view()].worker, 70]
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
    this.stage?.frame(INSETS[view], { set: view });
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
