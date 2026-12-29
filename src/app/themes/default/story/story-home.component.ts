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
  signal,
  untracked,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { afterNextPaint } from '../../../core/domain/thread-demo';
import { PICTURES } from '../../../core/domain/workers/photo.pictures';
import { fixPhoto, STRIPS } from '../../../core/domain/workers/photo.worker.logic';
import { ThemeService } from '../../../theming/theme.service';
import { AskButton } from './ask-button.component';
import { photoBox } from './photo/photo.print';
import { createScene, Scene } from './scene/scene';
import { boxSize } from './scene/scene.box';
import { SmallDoor } from './small-door.component';
import { StoryListComponent } from './story-list.component';
import { StoryProgress } from './story-progress.service';
import { StorySigns } from './story-signs.component';
import { afterTug, frameFor, greeting, homeSpot, tugFor } from './story.home';
import { findLevel, levelsOf, SIX_ID } from './story.levels';
import { createPace } from './story.pace';
import { bring } from './story.screens';
import { HOME_THINGS, tells, ThingId } from './story.signs';

/** From here on, the screen has a bar at the top (`.pp-bar`), and the "?" goes there. */
const WITH_BAR = '(min-width: 1080px)';
/** Where the foot of the box hangs, in units of the drawing: over the balls main juggles. */
const HANGS_AT = 118;
/** After the page is free again, the touches it kept take a moment to arrive. */
const TOUCHES_ARRIVE_MS = 60;
/** How long the finished box stays on the floor before another one comes down. */
const NEXT_BOX_MS = 1500;
/** The photo in the first box: not the one the first level starts with. */
const FIRST_PHOTO = PICTURES.indexOf('cake');
/** What is left over the page when it takes all the height there is, in px. */
const PAGE_AIR = 10;
/** Time to read that "Jugar" was heard late, before going. */
const LATE_MS = 2200;
/** How long he looks at each thing he tells whoever is new about. */
const GLANCE_MS = 1500;

/** Only the first time since the page was opened does main say "you're back". */
let greeted = false;

const painted = () => new Promise<void>((done) => afterNextPaint(done));

/**
 * The home is played: main juggles under a box that hangs from a rope with a sign that says not
 * to pull it. Pulling it blocks the page for real for a bit over a second, and what stops
 * answering is what is on it. Nothing else here ever blocks the page. The list of levels is
 * in its drawer; on a phone, below too.
 * Not encapsulated: the scene draws its SVG by code and its styles hang from `.jh`; the ones of
 * this screen, from `.hm`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  selector: 'default-story-home',
  imports: [AskButton, NgTemplateOutlet, RouterLink, SmallDoor, StoryListComponent, StorySigns],
  host: { '(document:keydown.escape)': 'closeAsk()' },
  template: `
    <ng-template #ask>
      <default-ask-button
        class="hm-ask"
        [open]="asking()"
        [off]="phase() !== 'idle'"
        (pressed)="toggleAsk($event)"
      />
    </ng-template>
    <article class="hm">
      @if (wide()) {
        <div class="hm-top pp-bar"><ng-container [ngTemplateOutlet]="ask" /></div>
      }
      <div
        #stage
        class="hm-stage"
        [attr.data-phase]="phase()"
        [attr.data-talking]="asked() ? 'main' : null"
      >
        <div class="jh hm-scene">
          <div class="jh-stage">
            <div #scene class="jh-scene" aria-hidden="true"></div>
          </div>
        </div>

        <div class="hm-left">
          <header #page class="hm-page" [class.pp-iced]="phase() === 'stuck'">
            <p class="hm-bar" aria-hidden="true"><i></i><i></i><i></i></p>
            <div class="hm-card" [class.is-back]="back()">
              <h1 class="hm-title">La historia de main</h1>
              <p class="hm-about">¿Viste cuando una página se traba? <b>Es por él.</b></p>
              <a class="pp-btn pp-btn--pop hm-play" [routerLink]="link(go().id)">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M7 4.500L20 12L7 19.500Z" />
                </svg>
                <span>{{ go().label }}</span>
              </a>
              @if (go().id !== sixId) {
                <a class="hm-door" [routerLink]="link(sixId)" [state]="{ dared: true }">
                  <default-small-door />
                  <span>Ya sé qué es un worker</span>
                </a>
              }
            </div>
          </header>
          <div #words class="hm-talk" aria-live="polite">
            @if (asking() ? tells(asked()) : says(); as line) {
              <p class="pp-bubble hm-says">
                {{ line }}
                <svg class="pp-bubble-tail hm-tail" viewBox="0 0 34 36" aria-hidden="true">
                  <path d="M3 -3L17 33L31 -3" />
                </svg>
              </p>
            }
          </div>
        </div>

        <button
          type="button"
          class="hm-rope"
          [attr.aria-label]="'Soga con un cartel: ' + sign()"
          [attr.aria-disabled]="phase() !== 'idle' || null"
          [class.is-held]="held()"
          (pointerdown)="grab($event)"
          (pointerup)="letGo()"
          (pointercancel)="loosen()"
          (keydown)="grabWithKeys($event)"
          (keyup)="letGoWithKeys($event)"
          (blur)="loosen()"
          (click)="tapped($event)"
          (contextmenu)="$event.preventDefault()"
        >
          <span class="hm-sign">{{ sign() }}</span>
          <span class="hm-grip"></span>
        </button>

        @if (asking()) {
          <default-story-signs
            class="hm-signs"
            clear=".hm-play, .hm-door span, .hm-says, .hm-ask"
            rather="
              .hm-title, .hm-sign, .hm-grip, .jh-block-box,
              .jh-crown, .jh-main-head, .jh-badge
            "
            [things]="things"
            [told]="asked()"
            [keys]="byKeys"
            (asked)="asked.set($event)"
            (closed)="closeAsk()"
          />
        }
        @if (!wide()) {
          <ng-container [ngTemplateOutlet]="ask" />
        }
      </div>

      <default-story-list class="hm-list" />
    </article>
  `,
  styleUrls: ['./scene/scene.scss', './story-home.component.scss'],
})
export class StoryHomeComponent {
  protected readonly themeId = inject(ThemeService).activeId;
  /** Where the small door goes. It isn't there when the button already goes to the same place. */
  protected readonly sixId = SIX_ID;
  private readonly progress = inject(StoryProgress);

  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly sceneHost = viewChild.required<ElementRef<HTMLElement>>('scene');
  private readonly page = viewChild.required<ElementRef<HTMLElement>>('page');
  private readonly words = viewChild.required<ElementRef<HTMLElement>>('words');
  private readonly askButton = viewChild.required(AskButton);

  /** `stuck`: main has the box and the page doesn't answer, for real. */
  protected readonly phase = signal<'idle' | 'falls' | 'stuck' | 'after'>('idle');
  protected readonly says = signal('');
  private readonly tugs = signal(0);
  protected readonly sign = computed(() => (this.tugs() ? '¿más?' : 'no tirar'));
  /** Each box brings another one. */
  private readonly picture = computed(
    () => PICTURES[(FIRST_PHOTO + this.tugs()) % PICTURES.length],
  );
  protected readonly held = signal(false);
  private readonly withBar = matchMedia(WITH_BAR);
  protected readonly wide = signal(this.withBar.matches);
  /** The signs are up, and main tells about the last one that was touched. */
  protected readonly asking = signal(false);
  protected readonly asked = signal<ThingId | null>(null);
  protected byKeys = false;
  protected readonly things = HOME_THINGS;
  protected readonly tells = tells;
  /** Whoever comes back has more to read on the button: where they were. */
  protected readonly back = this.progress.started;
  protected readonly go = computed(() => {
    if (!this.back()) return { id: this.progress.next().id, label: 'Jugar' };
    const { id, label } = this.progress.next();
    return id ? { id, label } : { id: SIX_ID, label: 'Otra vuelta: Seis cajas' };
  });

  private readonly talk = createPace();
  private readonly pace = createPace();
  private scene?: Scene;
  private heldFrom = 0;
  private growing = 0;
  /** The last time the page was blocked, and the touches made meanwhile. */
  private blocked = { from: 0, to: 0 };
  private touches = 0;
  /** The link that was touched with the page blocked: it goes, but late, as in any page. */
  private late: HTMLElement | null = null;
  private left = false;
  private calm = false;
  private upright = false;
  /** What he goes back to after answering something. */
  private resting = '';
  /** What already had its answer in words. It moves every time, but it says it once. */
  private readonly answered = new Set<ThingId>();

  constructor() {
    const destroyRef = inject(DestroyRef);
    const follow = ({ matches }: MediaQueryListEvent) => this.wide.set(matches);
    this.withBar.addEventListener('change', follow);
    destroyRef.onDestroy(() => this.withBar.removeEventListener('change', follow));
    // Starting over from the list, main has to introduce himself again.
    effect(() => {
      this.progress.started();
      untracked(() => void this.say(this.welcome()));
    });

    afterNextRender(() => {
      const stage = this.stage().nativeElement;
      this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const scene = createScene(this.sceneHost().nativeElement, this.calm);
      this.scene = scene;
      const frame = () => this.frame(scene);
      const resize = new ResizeObserver(frame);
      const page = this.page().nativeElement;
      resize.observe(stage);
      resize.observe(page);
      page.addEventListener('click', (event) => this.touchedPage(event));
      frame();
      // His photo takes a moment to make: main is seen first.
      void painted().then(() => {
        this.hangBox();
        // And what the button opens comes while this is looked at, and then what the door does.
        void bring(this.go().id).then(() => bring(SIX_ID));
        if (!this.back()) void this.glance();
      });
      scene.onTouch(({ who }) => {
        if (who === 'box' && this.phase() === 'idle') this.touchedBox();
      });
      const onTouch = (event: PointerEvent) => {
        if (this.wasBlocked(event)) this.touches++;
      };
      const onClick = (event: MouseEvent) => {
        const link = (event.target as Element).closest<HTMLElement>('.hm-card a');
        if (!link || !this.wasBlocked(event)) return;
        event.preventDefault();
        event.stopPropagation();
        this.late = link;
        // On a busy device it can get here when he has already counted the others.
        if (this.phase() !== 'stuck') void this.goLate();
      };
      addEventListener('pointerdown', onTouch, true);
      stage.addEventListener('click', onClick, true);
      destroyRef.onDestroy(() => {
        this.left = true;
        cancelAnimationFrame(this.growing);
        this.talk.stop();
        this.pace.stop();
        resize.disconnect();
        scene.destroy();
        removeEventListener('pointerdown', onTouch, true);
        stage.removeEventListener('click', onClick, true);
      });
    });
  }

  protected link(id: string | null): string[] {
    return id ? ['/t', this.themeId(), 'example', id] : ['/t', this.themeId()];
  }

  private welcome(): readonly string[] {
    const { progress } = this;
    const { id } = progress.next();
    const enough =
      !progress.isTold('enough') && levelsOf('enough').every((l) => progress.isDone(l.id));
    const lines = greeting({
      started: progress.started(),
      greeted,
      next: id ? { title: findLevel(id)!.title, half: progress.stateOf(id) === 'half' } : null,
      enough,
      lastIdea: progress.lastIdea(),
    });
    greeted = true;
    if (enough) progress.tell('enough');
    return lines;
  }

  /** One line after the other, each with its time to be read. The last one stays. */
  private async say(lines: readonly string[]): Promise<void> {
    this.talk.stop();
    this.resting = lines.at(-1) ?? '';
    for (const [i, line] of lines.entries()) {
      this.says.set(line);
      if (i < lines.length - 1) await this.talk.read(line);
    }
  }

  /** The page has just named him: he looks at what it says, and then at the rope he tells about. */
  private async glance(): Promise<void> {
    for (const thing of ['.hm-about', '.hm-grip']) {
      const box = this.stage().nativeElement.querySelector(thing)!.getBoundingClientRect();
      this.scene?.look(this.scene.toScene(box.x + box.width / 2, box.y + box.height / 2));
      await this.pace.wait(GLANCE_MS);
      if (this.phase() !== 'idle') break;
    }
    this.scene?.look(null);
  }

  /** Main goes where the page and his words leave him room, and they go where he is. */
  private frame(scene: Scene): void {
    const stage = this.stage().nativeElement;
    const { clientWidth: w, clientHeight: h } = stage;
    if (!w || !h) return;
    this.upright = h >= w;
    const page = this.page().nativeElement;
    const words = this.words().nativeElement;
    const above = page.offsetTop + page.offsetHeight;
    const spot = homeSpot(w, h, above, h - words.offsetTop);
    scene.frame(frameFor(w, h, spot));
    for (const [name, px] of Object.entries(spot)) stage.style.setProperty(`--${name}`, `${px}px`);
    // In a low window the two of them may not fit, one over the other: then they are drawn smaller.
    const foot = Math.max(...[page, words].map((el) => el.offsetTop + el.offsetHeight));
    const has = page.parentElement!.clientHeight - PAGE_AIR;
    stage.style.setProperty('--fit', `${Math.min(1, has / (foot - page.offsetTop))}`);
  }

  // ── What answers when it is touched ──
  /** Said once, and then he goes back to what he was saying. */
  private answer(thing: ThingId, line: string): void {
    if (this.answered.has(thing)) return;
    this.answered.add(thing);
    void this.say([line, this.resting]);
  }

  private moves(thing: Element | null, places: readonly string[]): void {
    if (this.calm) return;
    const steps = places.map((translate) => ({ translate }));
    thing?.animate(steps, 200);
  }

  /** It is heavy: it doesn't even swing. */
  private touchedBox(): void {
    const box = this.stage().nativeElement.querySelector('.jh-block-box');
    this.moves(box, ['0 0', '-2px 0', '2px 1px', '-1px 0', '0 0']);
    this.answer('box', 'Pesa tanto que ni se mueve. Mejor dejala ahí.');
  }

  private touchedPage(event: MouseEvent): void {
    if (this.phase() !== 'idle' || !this.scene || this.wasBlocked(event)) return;
    if ((event.target as Element).closest('a')) return;
    this.moves(this.page().nativeElement, ['0 0', '2px 3px', '0 0']);
    const svg = this.sceneHost().nativeElement.querySelector('svg')!;
    const from = new DOMPoint(event.clientX, event.clientY);
    const attend: (from: DOMPoint) => void = this.scene.attend;
    attend(from.matrixTransform(svg.getScreenCTM()!.inverse()));
    this.answer('page', 'Ese toque en la página lo atendí yo.');
  }

  // ── The signs: the room is quiet while they are up ──
  protected toggleAsk({ detail }: MouseEvent): void {
    if (this.asking()) {
      this.closeAsk();
      return;
    }
    this.asked.set(null);
    this.byKeys = !detail;
    this.asking.set(true);
    this.talk.pause();
    this.scene?.pause(true);
  }

  protected closeAsk(): void {
    if (!this.asking()) return;
    this.askButton().takeBack('.hm-signs');
    this.asking.set(false);
    this.asked.set(null);
    this.scene?.pause(false);
    this.talk.resume(true);
  }

  // ── The rope: a touch drops the box; from the second time on, holding it makes it bigger ──
  protected grab(event: PointerEvent): void {
    if (event.button || this.phase() !== 'idle') return;
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    this.hold();
  }

  protected grabWithKeys(event: KeyboardEvent): void {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat && this.phase() === 'idle') this.hold();
  }

  protected letGoWithKeys(event: KeyboardEvent): void {
    if (event.key === ' ' || event.key === 'Enter') this.letGo();
  }

  /** A click with nothing pressed before: it comes from a screen reader. */
  protected tapped(event: MouseEvent): void {
    if (!event.detail && this.phase() === 'idle') void this.drop(0);
  }

  private hold(): void {
    this.held.set(true);
    this.heldFrom = performance.now();
    if (!this.tugs()) return;
    const grow = () => {
      const { size } = tugFor(performance.now() - this.heldFrom, this.tugs());
      this.hangBox(size);
      this.growing = requestAnimationFrame(grow);
    };
    grow();
  }

  protected letGo(): void {
    if (!this.held()) return;
    this.stopHolding();
    void this.drop(performance.now() - this.heldFrom);
  }

  /** Something else took the finger, or the focus went away: nothing falls. */
  protected loosen(): void {
    if (!this.held()) return;
    this.stopHolding();
    this.hangBox();
  }

  /** Upright, it grows down: over it there is the page. */
  private hangBox(size = 1): void {
    const box = photoBox(this.picture());
    const more = this.upright ? boxSize({ ...box, size: size - 1 }).h : 0;
    this.scene?.hang({ ...box, size }, { y: HANGS_AT + more });
  }

  private stopHolding(): void {
    this.held.set(false);
    cancelAnimationFrame(this.growing);
  }

  private async drop(heldMs: number): Promise<void> {
    const { scene } = this;
    if (!scene) return;
    const tug = tugFor(heldMs, this.tugs());
    this.phase.set('falls');
    // The box is about to cut him off.
    void this.say(['¡No! ¡Esa no…!']);
    await scene.dropOnMain();
    if (this.left) return;
    this.says.set('');
    this.phase.set('stuck');
    await painted();
    await painted();

    this.touches = 0;
    const from = performance.now();
    Array.from(fixPhoto({ picture: this.picture(), strips: STRIPS, ms: tug.ms }));
    this.blocked = { from, to: performance.now() };
    await this.pace.wait(TOUCHES_ARRIVE_MS);

    this.tugs.update((n) => n + 1);
    this.phase.set('after');
    const picked = scene.thaw();
    if (this.late) return this.goLate();
    void this.say(afterTug(this.touches, this.tugs(), tug));
    await picked;
    await this.pace.wait(NEXT_BOX_MS);
    this.hangBox();
    this.phase.set('idle');
  }

  private async goLate(): Promise<void> {
    void this.say(['Ese toque recién me llega. ¡Vamos!']);
    await this.pace.wait(LATE_MS);
    const { late } = this;
    this.late = null; // one more touch, and they are already on their way
    late?.click();
  }

  /** The event carries when it was made, even if the page got to it later. */
  private wasBlocked({ timeStamp }: Event): boolean {
    return timeStamp > this.blocked.from && timeStamp < this.blocked.to;
  }
}
