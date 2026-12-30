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
import { ThemeService } from '../../../../theming/theme.service';
import { printAhead } from '../photo/photo.print';
import { StoryProgress } from '../story-progress.service';
import { createLevelAudio, LevelAudio, SOUND_KEY } from '../story.audio';
import { MINUTE_ID } from '../story.levels';
import { MinuteCardComponent } from './minute-card.component';
import { MinutePageComponent, PageTouch } from './minute-page.component';
import { Card, key, Part, PHOTOS } from './minute.desk';
import type { At } from './minute.layout';
import { MinutePlay } from './minute.play';
import { MinuteStage } from './minute.stage';
import { GIVE_IT_TO_ME, labelOf } from './minute.words';
import { MinuteWorks } from './minute.works';

const readSound = () => {
  try {
    return localStorage.getItem(SOUND_KEY) === 'on';
  } catch {
    return false;
  }
};

/** Without a tap for this long, the hand shows what to do. */
const IDLE_MS = 2600;

/**
 * "Un minuto", the way into the game, on a screen of its own: the player does by hand what main does
 * all day, and only at the end finds out who main is. Not encapsulated: the scene of main draws its
 * SVG by code and its styles hang from `.jh`; the ones of this screen, from `.min`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  selector: 'default-minute',
  imports: [MinuteCardComponent, MinutePageComponent, RouterLink],
  host: {
    '(document:keydown)': 'type($event)',
    '(document:visibilitychange)': 'hush()',
  },
  template: `
    <article
      class="min"
      [attr.data-phase]="play.phase()"
      [attr.data-talking]="talking() ? 'main' : null"
      [class.with-main]="play.withMain()"
    >
      <header class="min-top pp-bar">
        <h1 class="min-title">
          Un minuto
          @if (play.withMain()) {
            <span>siendo main</span>
          }
        </h1>
        <button
          type="button"
          class="pp-btn pp-btn--icon min-sound"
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

      <div #stage class="min-stage" (pointerdown)="works.noteTouch($event)">
        <svg #desk class="min-desk" aria-hidden="true"></svg>
        <div class="jh min-room">
          <div class="jh-stage"><div #scene class="jh-scene" aria-hidden="true"></div></div>
        </div>

        <default-minute-page
          #page
          class="min-page"
          [class.pp-iced]="play.stuck()"
          [view]="play.page()"
          [offers]="play.offers()"
          (touched)="touchPage($event)"
        />
        <p class="min-note" aria-live="polite">
          <span>{{ play.note() }}</span>
        </p>

        <div #cards class="min-cards">
          @for (card of play.cards(); track card.id; let first = $first) {
            <button
              type="button"
              class="min-card"
              [attr.data-id]="card.id"
              [attr.data-kind]="card.kind"
              [class.is-calling]="first && calling()"
              [attr.aria-label]="labelOf(card, play.taps())"
              [attr.aria-disabled]="!first || null"
              (click)="tap(card, $event)"
            >
              <default-minute-card [card]="card" [taps]="play.taps()" />
            </button>
          }
        </div>
        <svg #hands class="min-hands" aria-hidden="true"></svg>
        <div #air class="min-air" aria-hidden="true"></div>
        @if (play.asking()) {
          <p class="pp-bubble pp-bubble--violet min-asks">{{ giveIt }}</p>
        }
        <svg #cursor class="min-cursor" viewBox="-3 -3 30 38" aria-hidden="true">
          <path d="M0 0V26L6.500 20.500L11 31L16 29L11.500 18.500H20Z" />
        </svg>

        @if (play.withMain()) {
          <div class="min-talk" aria-live="polite">
            @if (play.line(); as line) {
              <p class="pp-bubble min-says">
                {{ line }}
                <svg class="pp-bubble-tail min-tail" viewBox="0 0 34 36" aria-hidden="true">
                  <path d="M3 -3L17 33L31 -3" />
                </svg>
              </p>
            }
            @if (play.phase() === 'over') {
              <p class="min-go">
                <a #go class="pp-btn pp-btn--pop" [routerLink]="nextLink()">{{ next().label }}</a>
                <button type="button" class="pp-btn" (click)="again()">Otra vez</button>
              </p>
            }
          </div>
        }
        @if (play.phase() === 'dare') {
          <button
            type="button"
            class="min-box"
            aria-label="Soltarle la caja a main"
            (click)="play.drop()"
          ></button>
        }
      </div>
    </article>
  `,
  styleUrls: ['../scene/scene.scss', './minute.component.scss'],
})
export class MinuteComponent {
  /** Its photos, before anybody opens it (`bring`). */
  static readonly prepare = () => printAhead(PHOTOS);

  private readonly themeId = inject(ThemeService).activeId;
  private readonly progress = inject(StoryProgress);
  private readonly injector = inject(Injector);

  private readonly stageEl = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly deskEl = viewChild.required<ElementRef<SVGSVGElement>>('desk');
  private readonly handsEl = viewChild.required<ElementRef<SVGSVGElement>>('hands');
  private readonly cardsEl = viewChild.required<ElementRef<HTMLElement>>('cards');
  private readonly airEl = viewChild.required<ElementRef<HTMLElement>>('air');
  private readonly cursorEl = viewChild.required<ElementRef<HTMLElement>>('cursor');
  private readonly sceneEl = viewChild.required<ElementRef<HTMLElement>>('scene');
  private readonly goEl = viewChild<ElementRef<HTMLElement>>('go');
  private readonly page = viewChild.required<MinutePageComponent>('page');

  protected readonly giveIt = GIVE_IT_TO_ME;
  protected readonly labelOf = labelOf;

  // ── Who works, who moves and who tells ──
  protected readonly works = new MinuteWorks();
  private readonly stage = new MinuteStage();
  protected readonly play = new MinutePlay(this.stage, this.works);

  protected readonly next = computed(() => this.progress.nextStep(MINUTE_ID));
  protected readonly nextLink = computed(() => {
    const { id } = this.next();
    return id ? ['/t', this.themeId(), 'example', id] : ['/t', this.themeId()];
  });

  /** Whoever plays with the keyboard keeps the focus on the card that is next. */
  private byKeyboard = false;
  /** The last key was a letter, and nobody did a card since. */
  private writing = false;
  /** The hand shows what to do. */
  protected readonly calling = signal(false);
  protected readonly talking = signal(false);

  // ── Sound: off until somebody asks for it, and then it is remembered ──
  protected readonly soundOn = signal(readSound());
  private audio: LevelAudio | null = null;
  private readonly mood = computed(() => {
    const phase = this.play.phase();
    if (phase === 'over') return 'won';
    return phase === 'helped' ? 'worker' : 'main';
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    effect(() => this.audio?.mood(this.mood()));
    effect(() => {
      if (this.play.phase() === 'over') {
        untracked(() => this.progress.completePath(MINUTE_ID, 'seen'));
      }
    });
    // A card waits in the hands of the player, and nothing happens.
    effect((onCleanup) => {
      const [first] = this.play.cards();
      this.play.taps();
      this.calling.set(false);
      const dared = this.play.phase() === 'dare';
      if ((!first || this.play.asking()) && !dared) return;
      const timer = setInterval(() => {
        this.calling.set(true);
        this.stage.beckon();
      }, IDLE_MS);
      onCleanup(() => clearInterval(timer));
    });
    effect(() => {
      this.play.cards();
      this.play.phase();
      if (untracked(() => this.byKeyboard)) this.keepFocus();
    });
    // Main moves his mouth for as long as the line takes to say.
    effect((onCleanup) => {
      const line = calm ? '' : this.play.line();
      this.talking.set(!!line);
      if (!line) return;
      const ms = Math.min(2400, 400 + line.length * 26);
      const timer = setTimeout(() => this.talking.set(false), ms);
      onCleanup(() => clearTimeout(timer));
    });

    afterNextRender(() => {
      const stage = this.stageEl().nativeElement;
      this.stage.mount(
        {
          stage,
          page: this.page(),
          cursor: this.cursorEl().nativeElement,
          desk: this.deskEl().nativeElement,
          hands: this.handsEl().nativeElement,
          cards: this.cardsEl().nativeElement,
          air: this.airEl().nativeElement,
          scene: this.sceneEl().nativeElement,
          drawn: () => new Promise((done) => this.afterDraw(done)),
        },
        calm,
      );
      this.stage.onCue((cue) => this.audio?.cue(cue));
      if (this.soundOn()) this.startAudio();
      const resize = new ResizeObserver(() => this.stage.arrange());
      resize.observe(stage);
      void this.play.start();
      destroyRef.onDestroy(() => {
        resize.disconnect();
        this.play.stop();
        this.works.destroy();
        this.stage.destroy();
        this.audio?.destroy();
      });
    });
  }

  private afterDraw(act: () => void): void {
    afterNextRender(act, { injector: this.injector });
  }

  protected tap(card: Card, { detail }: MouseEvent): void {
    this.byKeyboard = !detail;
    this.writing = false;
    this.play.tap(card.id);
  }

  protected touchPage({ part, event }: PageTouch): void {
    const { left, top } = this.stageEl().nativeElement.getBoundingClientRect();
    // From the keyboard there is no point: it comes out of the middle of what was pressed.
    const from = event.detail
      ? { x: event.clientX - left, y: event.clientY - top }
      : this.middleOf(part);
    if (part === 'photo') this.play.press(from);
    else this.play.touch({ kind: part === 'heart' ? 'heart' : 'poke' }, from);
  }

  private middleOf(part: Part | null): At {
    const { left, top } = this.stageEl().nativeElement.getBoundingClientRect();
    const { x, y, width, height } = this.page().rectOf(part);
    return { x: x + width / 2 - left, y: y + height / 2 - top };
  }

  /** There is a field on the page, with its cursor: whatever is typed goes there, as any touch. */
  protected type(event: KeyboardEvent): void {
    const { key: typed, repeat, ctrlKey, metaKey, altKey } = event;
    const target = event.target as Element;
    // With the list of levels over the screen, no key is for what is under it.
    if (this.stageEl().nativeElement.closest('[inert]')) return;
    // On a button a space presses it, once. After a letter, it is one more.
    const space = typed === ' ';
    if (typed === 'Enter' || (space && target.closest('button, a'))) {
      // On one of the page it is a touch, and main also has to know when it was made.
      if (target.closest('.min-page') && !(space && repeat)) this.works.noteTouch(event);
      return;
    }
    if (typed.length !== 1 || ctrlKey || metaKey || altKey) return;
    if (space) {
      if (!this.writing) return; // it was for a card that is already gone
      event.preventDefault(); // it would move the page
    }
    this.writing = true;
    this.works.noteTouch(event);
    this.play.touch(key(typed), this.middleOf('field'));
  }

  protected again(): void {
    void this.play.start();
  }

  /** The button that was pressed is gone with its card: the focus goes to what comes next. */
  private keepFocus(): void {
    this.afterDraw(() => {
      const stage = this.stageEl().nativeElement;
      if (document.activeElement !== document.body && stage.contains(document.activeElement)) {
        return;
      }
      // Main has the photo: what he asks for now is to touch the page.
      const { asked, fixed } = this.play.page();
      const his = this.play.withMain() && (asked || fixed === PHOTOS.length);
      const next =
        this.goEl()?.nativeElement ??
        stage.querySelector<HTMLElement>(his ? '.min-heart' : '.min-box, .min-card');
      next?.focus();
    });
  }

  private startAudio(): void {
    this.audio = createLevelAudio({ drum: false });
    this.audio?.mood(this.mood());
  }

  /** Nobody is watching: the music waits. */
  protected hush(): void {
    this.audio?.hold(document.hidden);
  }

  protected toggleSound(): void {
    const on = !this.soundOn();
    this.soundOn.set(on);
    try {
      localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
    } catch {
      // Without a memory it starts off the next time.
    }
    if (on && !this.audio) this.startAudio();
    this.audio?.setMuted(!on);
  }
}
