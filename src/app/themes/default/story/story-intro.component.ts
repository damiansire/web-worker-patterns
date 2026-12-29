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
  signal,
  untracked,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ThemeService } from '../../../theming/theme.service';
import { AskButton } from './ask-button.component';
import { IntroPage } from './intro/intro-page.component';
import { EMPTY_DESK, keyCard } from './intro/intro.desk';
import { handFor } from './intro/intro.hand';
import { IntroPlay, Line } from './intro/intro.play';
import { createProps, IntroProps } from './intro/intro.props';
import { tellIntro } from './intro/intro.script';
import { firstMissing, STEP_TITLES } from './intro/intro.steps';
import { INSETS, placeOver, View, viewFor } from './level/level.layout';
import { Piece, pieces } from './level/level.words';
import { photoBox } from './photo/photo.print';
import { createScene, Scene } from './scene/scene';
import { StoryHand } from './story-hand.component';
import { StoryProgress } from './story-progress.service';
import { StorySigns } from './story-signs.component';
import type { Gesture } from './story.hand';
import { findLevel, INTRO_ID, INTRO_STEP_IDS, IntroStepId } from './story.levels';
import { INTRO_THINGS, newIn, tells, ThingId } from './story.signs';
import { underList, waitsUnseen } from './story.wait';

/** What is told in slow motion, for whoever asks. */
const SLOW: Readonly<Partial<Record<IntroStepId, string>>> = {
  tray: 'De verdad, cada toque me lleva milésimas. Así lo podés ver.',
  busy: 'Esto lo actúo: con la página trabada no verías caer nada.',
  recap: 'De verdad doy muchas vueltas por segundo. Así la podés ver.',
};

/**
 * The entry level, "Conocé a main": what the main thread is, told by himself in five short steps
 * inside the scene. There is nothing to beat. What is said and done is written in
 * `intro/intro.script.ts` and played by `IntroPlay`; this component puts it on the screen, laid
 * out like the rest of the levels (`level/level-layout.scss`).
 *
 * Without encapsulation: the scene creates its SVG by code. Its styles hang from `.jh`, the ones
 * shared by every screen with a scene from `.lv`, and the ones of this level from `.in`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  selector: 'default-story-intro',
  imports: [AskButton, NgTemplateOutlet, RouterLink, IntroPage, StoryHand, StorySigns],
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <article
      #root
      class="lv in"
      [attr.data-view]="view()"
      [attr.data-step]="step()"
      [attr.data-talking]="talking()"
      [class.is-asking]="asking()"
    >
      <header class="in-head pp-bar">
        <h1 class="in-title">{{ title }}</h1>
        <div class="in-steps">
          <button
            type="button"
            class="pp-btn in-count"
            aria-controls="in-list"
            [attr.aria-expanded]="listing()"
            (click)="toggleList()"
          >
            <span class="in-dots" aria-hidden="true">
              @for (s of steps(); track s.id) {
                <i [class.is-done]="s.done" [class.is-here]="s.here"></i>
              }
            </span>
            {{ index() + 1 }} de {{ steps().length }}
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
          @if (listing()) {
            <ol id="in-list" class="pp-card in-list">
              @for (s of steps(); track s.id; let i = $index) {
                <li>
                  <button
                    type="button"
                    [attr.aria-current]="s.here ? 'step' : null"
                    (click)="go(i)"
                  >
                    <i [class.is-done]="s.done" [class.is-here]="s.here" aria-hidden="true">{{
                      s.done ? '✓' : i + 1
                    }}</i>
                    {{ s.title }}
                  </button>
                </li>
              }
            </ol>
          }
        </div>
        <button
          type="button"
          class="pp-btn pp-btn--icon in-pause"
          [attr.aria-pressed]="stopped()"
          aria-label="Pausa"
          title="Pausa"
          (click)="togglePause()"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12" /></svg>
        </button>
        @if (view() === 'wide') {
          <ng-container [ngTemplateOutlet]="ask" />
        }
      </header>
      <ng-template #ask>
        <default-ask-button
          class="lv-ask"
          [open]="asking()"
          [news]="fresh()?.name ?? null"
          [off]="play()?.iced() ?? false"
          (pressed)="toggleAsk($event)"
        />
      </ng-template>

      <div #set class="lv-set" (pointerdown)="play()?.stir()">
        <section
          class="lv-talk"
          aria-label="La charla"
          [attr.data-who]="line()?.who"
          [attr.inert]="behind()"
        >
          <p class="lv-sr" aria-live="polite">{{ spoken() }}</p>
          @if (!asking() && play()?.before(); as said) {
            <p class="lv-before" aria-hidden="true">{{ said.text }}</p>
          }
          <div class="pp-bubble lv-bubble" [class.pp-bubble--ice]="line()?.who === 'note'">
            <svg class="pp-bubble-tail lv-tail" viewBox="0 0 80 40" aria-hidden="true">
              <path d="M0 4L76 24L0 34" />
            </svg>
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
            @if (!asking() && !word() && !listing() && play()?.reading()) {
              <button type="button" class="lv-read" aria-label="Ya lo leí, seguir" (click)="skip()">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l9 7-9 7z" /></svg>
              </button>
            }
          </div>
        </section>

        <section class="pp-card lv-stage" aria-label="El escenario" [attr.inert]="behind()">
          <div class="jh lv-scene">
            <div class="jh-stage">
              <div #scene class="jh-scene" aria-hidden="true"></div>
            </div>
          </div>
          @if (hand(); as at) {
            <default-story-hand
              class="lv-hand"
              [gesture]="at.gesture"
              [style.--x]="at.x"
              [style.--y]="at.y"
              [style.--turn]="(at.turn ?? 0) + 'deg'"
              [style.--dx]="at.far?.x"
              [style.--dy]="at.far?.y"
            >
              @if (at.far) {
                <i class="in-ghost"></i>
              }
            </default-story-hand>
          }
          @if (!play()?.page()) {
            <ng-container [ngTemplateOutlet]="slowly" />
          }
          @if (view() === 'tall') {
            <ng-container [ngTemplateOutlet]="ask" />
          }
        </section>

        @if (play()?.page()) {
          <default-intro-page
            class="lv-page"
            [likes]="desk().likes"
            [typed]="desk().typed"
            [iced]="play()?.iced() ?? false"
            [hand]="handOnPage()"
            [attr.inert]="behind()"
            (loved)="play()?.drop({ kind: 'heart' })"
            (poked)="play()?.drop({ kind: 'poke' }, $event)"
            (typing)="play()?.drop(cardOf($event))"
          >
            <ng-container [ngTemplateOutlet]="slowly" />
          </default-intro-page>
        }
        <ng-template #slowly>
          @if (slow(); as meaning) {
            <button
              type="button"
              class="in-slow"
              (click)="explain({ text: 'En cámara lenta.', meaning })"
            >
              <span>en&nbsp;cámara lenta</span>
            </button>
          }
        </ng-template>

        <!-- What you can answer: always in the same place. -->
        <div
          #actions
          class="lv-actions"
          role="group"
          aria-label="Qué podés hacer"
          [attr.inert]="behind()"
        >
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
          } @else if (play()?.told()) {
            @if (missing(); as step) {
              <button type="button" class="pp-btn pp-btn--pop lv-act" (click)="go(step.i)">
                Ver «{{ step.title }}»
              </button>
            }
            <a
              class="pp-btn pp-btn--pop lv-act"
              [class.is-plain]="missing()"
              [routerLink]="nextLink()"
              >{{ next().label }}</a
            >
            @if (!missing()) {
              <button type="button" class="pp-btn pp-btn--pop lv-act is-plain" (click)="go(0)">
                <svg class="lv-again" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 12a7 7 0 1 0 2.4-5.3M5 4v4.5h4.5" />
                </svg>
                Otra vez
              </button>
            }
          } @else if (play()?.reply(); as reply) {
            <button
              type="button"
              class="pp-btn pp-btn--pop lv-act"
              [class.pp-btn--main]="reply.id === 'box'"
              (click)="answer(reply.id, $event)"
            >
              @if (reply.id === 'box') {
                <i class="lv-box" aria-hidden="true"></i>
              }
              {{ reply.label }}
            </button>
          }
        </div>

        <svg #air class="in-air" aria-hidden="true"></svg>

        @if (asking()) {
          <default-story-signs
            class="lv-signs"
            clear=".lv-bubble, .lv-actions, .lv-ask, .in-count, .in-pause"
            rather="
              .lv-page, .in-paper, .jh-block-box, .jh-tray-front, .jh-card,
              .jh-crown, .jh-main-head, .jh-badge, .jh-plaque
            "
            [things]="things()"
            [told]="asked()"
            [fresh]="marked()"
            [keys]="byKeys"
            (asked)="asked.set($event)"
            (closed)="closeAsk()"
          />
        }

        @if (stopped()) {
          <div class="in-stopped" role="group" aria-labelledby="in-stopped-title">
            <h2 id="in-stopped-title">{{ away() ? '¿Seguimos?' : 'En pausa' }}</h2>
            <button type="button" class="pp-btn pp-btn--pop" (click)="play()?.resume()">
              Seguir
            </button>
          </div>
        }
      </div>
    </article>
  `,
  styleUrls: ['./scene/scene.scss', './level/level-layout.scss', './story-intro.component.scss'],
})
export class StoryIntroComponent {
  private readonly progress = inject(StoryProgress);
  private readonly injector = inject(Injector);
  private readonly themeId = inject(ThemeService).activeId;
  private readonly setEl = viewChild.required<ElementRef<HTMLElement>>('set');
  private readonly sceneEl = viewChild.required<ElementRef<HTMLElement>>('scene');
  private readonly airEl = viewChild.required<ElementRef<SVGSVGElement>>('air');
  private readonly actionsEl = viewChild.required<ElementRef<HTMLElement>>('actions');
  private readonly page = viewChild(IntroPage);
  private readonly askButton = viewChild(AskButton);

  protected readonly title = findLevel(INTRO_ID)!.title;
  /** This go at the talk. Going to another step is a new one. */
  protected readonly play = signal<IntroPlay | null>(null);
  /** What the player did to the page stays from one step to the next. */
  protected readonly desk = signal(EMPTY_DESK);
  protected readonly step = computed(() => this.play()?.step() ?? INTRO_STEP_IDS[0]);
  protected readonly index = computed(() => INTRO_STEP_IDS.indexOf(this.step()));
  protected readonly steps = computed(() =>
    INTRO_STEP_IDS.map((id, i) => ({
      id,
      title: STEP_TITLES[id],
      done: this.isDone(id),
      here: i === this.index(),
    })),
  );
  /** A step that was jumped over. */
  protected readonly missing = computed(() => {
    const i = INTRO_STEP_IDS.findIndex((id) => !this.isDone(id));
    return i < 0 ? null : { i, title: STEP_TITLES[INTRO_STEP_IDS[i]] };
  });
  protected readonly next = computed(() => this.progress.nextStep(INTRO_ID));
  protected readonly nextLink = computed(() => {
    const { id } = this.next();
    return id ? ['/t', this.themeId(), 'example', id] : ['/t', this.themeId()];
  });

  // ── The talk ──
  protected readonly line = computed<Line | null>(() =>
    this.asking() ? { who: 'main', text: tells(this.asked()) } : (this.play()?.line() ?? null),
  );
  /** The line cut in pieces. In an array, so that each new line comes in as a new paragraph. */
  protected readonly shown = computed(() => {
    const line = this.line();
    if (!line) return [];
    return [{ line, pieces: this.asking() ? [{ text: line.text } as Piece] : pieces(line.text) }];
  });
  /** For a screen reader: who says it, and what. */
  protected readonly spoken = computed(() => {
    const line = this.line();
    return line ? (line.who === 'note' ? line.text : `main: ${line.text}`) : '';
  });
  protected readonly talking = signal<'main' | null>(null);
  /** It is the player's turn: a hand does it in the room, or on the page if it is done there. */
  protected readonly hand = computed(() => {
    const reply = this.asking() ? null : this.play()?.reply();
    return reply ? handFor(reply.id, this.view()) : null;
  });
  protected readonly handOnPage = computed<Gesture | null>(() => {
    const play = this.asking() ? null : this.play();
    if (play?.pointing()) return 'tap';
    return play?.reply()?.id === 'five' ? 'taps' : null;
  });
  protected readonly slow = computed(() => (this.play()?.slow() ? SLOW[this.step()] : null));
  /** What is being explained: the talk waits for it. */
  protected readonly word = signal<Piece | null>(null);
  protected readonly listing = signal(false);
  /** The signs are up: the talk waits, and main tells about the last one that was touched. */
  protected readonly asking = signal(false);
  protected readonly asked = signal<ThingId | null>(null);
  protected byKeys = false;
  protected readonly things = computed(() => INTRO_THINGS[this.step()]);
  /** What the "?" announces as new until it is opened, and then the sign with its mark. */
  private readonly seen = signal<ReadonlySet<ThingId>>(new Set());
  protected readonly fresh = computed(() => newIn(this.step(), this.seen()));
  protected readonly marked = signal<ThingId | null>(null);
  /** The list of levels is over the screen, and the talk waits. */
  private readonly held = waitsUnseen(this.play, underList());
  protected readonly stopped = computed(
    () =>
      !!this.play()?.paused() && !this.word() && !this.listing() && !this.asking() && !this.held(),
  );
  /** For what the pause covers: it can't be pressed. */
  protected readonly behind = computed(() => (this.stopped() ? '' : null));
  /** It stopped because the player left the tab. */
  protected readonly away = signal(false);

  protected readonly view = signal<View>(viewFor(innerWidth, innerHeight));
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private scene?: Scene;
  private props?: IntroProps;
  /** The last button was pressed with the keyboard: the focus follows the talk. */
  private byKeyboard = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const host = this.sceneEl().nativeElement;
      const set = this.setEl().nativeElement;
      const scene = createScene(host, this.calm, { juggles: false });
      const props = createProps(host, this.airEl().nativeElement, scene, this.calm);
      this.scene = scene;
      this.props = props;
      scene.onView(() => placeOver(scene, set));
      scene.onCue((cue) => this.play()?.onCue(cue));
      scene.onTouch((touch) => this.play()?.onTouch(touch, props.onScreen(touch)));
      props.onAnswer((id) => this.play()?.choose(id));

      this.arrange(true);
      const resized = new ResizeObserver(() => this.arrange());
      resized.observe(set);
      // The talk doesn't go on by itself with nobody watching. On the player's turn it was waiting.
      const onVisibility = () => {
        const play = this.play();
        if (!document.hidden || !play || play.told() || play.idle) return;
        this.away.set(!play.paused() || this.away());
        play.pause();
      };
      document.addEventListener('visibilitychange', onVisibility);
      destroyRef.onDestroy(() => {
        resized.disconnect();
        document.removeEventListener('visibilitychange', onVisibility);
        this.play()?.end();
        props.destroy();
        scene.destroy();
      });
      this.start(this.progress.isDone(INTRO_ID) ? 0 : firstMissing((id) => this.isDone(id)));
    });

    // Main moves his mouth for as long as the line takes to say.
    effect((onCleanup) => {
      const line = this.line();
      const quiet = !line || line.who === 'note' || this.calm;
      this.talking.set(quiet ? null : 'main');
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
    // With the keyboard, the focus goes to what comes next: the button it was on is gone.
    effect(() => {
      const play = this.play();
      if (play?.pointing() || play?.reply() || play?.told()) untracked(() => this.followFocus());
    });
  }

  private isDone(id: IntroStepId): boolean {
    return this.progress.isDone(INTRO_ID) || this.progress.isPathDone(INTRO_ID, id);
  }

  /** Tells the talk from a step on. */
  private start(from: number): void {
    const { scene, props } = this;
    if (!scene || !props) return;
    this.play()?.end();
    this.clearAside();
    scene.pause(false);
    scene.reset();
    props.reset();
    const play = new IntroPlay({
      scene,
      props,
      box: () => photoBox('snow'),
      desk: this.desk,
      page: () => this.page(),
      finished: (id) => this.progress.completePath(INTRO_ID, id),
      missing: () => {
        const step = this.missing();
        return step && step.i < INTRO_STEP_IDS.length - 1 ? step.title : null;
      },
    });
    this.play.set(play);
    // What was still waiting in the tray is gone: the field goes back to what main did.
    this.page()?.write(this.desk().typed);
    void play.run((p) => tellIntro(p, from));
  }

  // ── What the player does ──
  protected go(i: number): void {
    this.start(i);
  }

  protected answer(id: Parameters<IntroPlay['choose']>[0], event: MouseEvent): void {
    this.byKeyboard = event.detail === 0;
    this.play()?.choose(id);
  }

  protected cardOf({ before, after }: { before: string; after: string }) {
    return keyCard(before, after);
  }

  /** Typing goes to the field of the page, wherever the focus is. */
  protected onKey(event: KeyboardEvent): void {
    this.play()?.stir();
    // With the list of levels over the screen, no key is for what is under it.
    if (this.setEl().nativeElement.closest('[inert]')) return;
    if (event.key === 'Escape') {
      if (this.asking()) this.closeAsk();
      else if (this.word()) this.closeWord();
      else if (this.listing()) this.toggleList();
      return;
    }
    const { key, ctrlKey, metaKey, altKey, target } = event;
    if (this.asking()) return;
    if (key.length !== 1 || key === ' ' || ctrlKey || metaKey || altKey) return;
    if ((target as Element).closest?.('input, textarea, [contenteditable]')) return;
    this.page()?.focus('field');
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
    this.play()?.pause();
  }

  protected closeWord(): void {
    this.word.set(null);
    this.play()?.resume();
  }

  protected toggleAsk({ detail }: MouseEvent): void {
    if (this.asking()) {
      this.closeAsk();
      return;
    }
    this.clearAside();
    this.asked.set(null);
    this.marked.set(this.fresh()?.id ?? null);
    this.seen.update((seen) => new Set([...seen, ...this.things()]));
    this.byKeys = !detail;
    this.asking.set(true);
    this.play()?.pause();
  }

  protected closeAsk(): void {
    this.askButton()?.takeBack('.lv-signs, .lv-act');
    this.asking.set(false);
    this.play()?.resume(true);
  }

  /** Whatever was being looked at besides the talk. */
  private clearAside(): void {
    this.word.set(null);
    this.listing.set(false);
    this.asking.set(false);
  }

  protected toggleList(): void {
    this.word.set(null);
    this.asking.set(false);
    this.listing.update((open) => !open);
    if (this.listing()) this.play()?.pause();
    else this.play()?.resume();
  }

  protected togglePause(): void {
    const play = this.play();
    if (!play) return;
    // Read first: a word or the signs had it stopped too, and from there this goes to the pause.
    const stopped = this.stopped();
    this.clearAside();
    if (stopped) play.resume();
    else play.pause();
  }

  /** Everything where it fits, for the room there is. */
  private arrange(first = false): void {
    const view = viewFor(this.setEl().nativeElement.clientWidth, innerHeight);
    if (view === this.view() && !first) return;
    this.view.set(view);
    this.scene?.frame(INSETS[view], { set: view === 'wide' ? 'turn' : view });
    this.props?.place(view);
  }

  private followFocus(): void {
    const toButton = () =>
      this.actionsEl()
        .nativeElement.querySelector<HTMLElement>('.lv-act')
        ?.focus({ preventScroll: true });
    afterNextRender(
      () => {
        const [play, page] = [this.play(), this.page()];
        // The heart is still there after touching it, and what comes next is somewhere else. Not while
        // they are at it: the key that was for the heart would answer without meaning to.
        if (play?.reply() && page?.isOnHeart()) {
          const go = () => play.reply() && page.isOnHeart() && toButton();
          play.quiet(900).then(go, () => undefined);
          return;
        }
        if (!this.byKeyboard) return;
        // On something else, it stays there. On the whole screen, it is as good as nowhere.
        const here = document.activeElement;
        if (here && !here.contains(this.setEl().nativeElement)) return;
        if (play?.pointing()) page?.focus('heart');
        else toButton();
      },
      { injector: this.injector },
    );
  }
}
