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
import { Router, RouterLink } from '@angular/router';
import { afterNextPaint } from '../../../core/domain/thread-demo';
import { countPrimesFor } from '../../../core/domain/workers/primes.worker.logic';
import { ThemeService } from '../../../theming/theme.service';
import { createScene, Scene } from './scene/scene';
import { MAIN_AT } from './scene/scene.art';
import { PRIMES_BOX } from './scene/scene.box';
import { StoryListComponent } from './story-list.component';
import { StoryProgress } from './story-progress.service';
import { afterTug, frameFor, greeting, homeSpot, tugFor } from './story.home';
import { findLevel, levelsOf } from './story.levels';
import { FINALE_ID } from './story.next-step';
import { createPace } from './story.pace';

/** Where the foot of the box hangs, in units of the drawing: over the balls main juggles. */
const HANGS_AT = 118;
/** The rope, next to the box. */
const ROPE_X = MAIN_AT.x + 192;
/** After the page is free again, the touches it kept take a moment to arrive. */
const TOUCHES_ARRIVE_MS = 60;
/** How long the finished box stays on the floor before another one comes down. */
const NEXT_BOX_MS = 1500;
/** Time to read that "Jugar" was heard late, before going. */
const LATE_MS = 2200;

/** Only the first time since the page was opened does main say "you're back". */
let greeted = false;

const painted = () => new Promise<void>((done) => afterNextPaint(done));

/**
 * The home is played: main juggles under a box that hangs from a rope with a sign that says not
 * to pull it. Pulling it blocks the page for real for a bit over a second, and what stops
 * answering is what is on it. Nothing else here ever blocks the page. The list of levels is
 * always at the side when there is room; without it, it goes below.
 * Not encapsulated: the scene draws its SVG by code and its styles hang from `.jh`; the ones of
 * this screen, from `.hm`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  selector: 'default-story-home',
  imports: [RouterLink, StoryListComponent],
  template: `
    <article class="hm">
      <div #stage class="hm-stage" [attr.data-phase]="phase()">
        <div class="jh hm-scene">
          <div class="jh-stage">
            <div #scene class="jh-scene" aria-hidden="true"></div>
          </div>
        </div>

        <div class="hm-left">
          <header #page class="hm-page" [class.pp-iced]="phase() === 'stuck'">
            <p class="hm-bar"><i></i><i></i><i></i>Un juego sobre Web Workers</p>
            <div class="hm-card">
              <h1 class="hm-title">La historia de main</h1>
              <p class="hm-for">Con algo de JavaScript alcanza.</p>
              <a class="pp-btn pp-btn--pop hm-play" [routerLink]="link(go().id)">
                <span>{{ go().label }}</span>
                <span aria-hidden="true">→</span>
              </a>
            </div>
          </header>
          <div #words class="hm-talk" aria-live="polite">
            @if (says(); as line) {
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
          aria-label="Soga con un cartel: no tirar"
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
          <span class="hm-sign">{{ tugs() ? '¿más?' : 'no tirar' }}</span>
          <span class="hm-grip"></span>
        </button>
      </div>

      <default-story-list class="hm-list" />
    </article>
  `,
  styleUrls: ['./scene/scene.scss', './story-home.component.scss'],
})
export class StoryHomeComponent {
  private readonly themeId = inject(ThemeService).activeId;
  private readonly progress = inject(StoryProgress);
  private readonly router = inject(Router);

  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly sceneHost = viewChild.required<ElementRef<HTMLElement>>('scene');
  private readonly page = viewChild.required<ElementRef<HTMLElement>>('page');
  private readonly words = viewChild.required<ElementRef<HTMLElement>>('words');

  /** `stuck`: main has the box and the page doesn't answer, for real. */
  protected readonly phase = signal<'idle' | 'falls' | 'stuck' | 'after'>('idle');
  protected readonly says = signal('');
  protected readonly tugs = signal(0);
  protected readonly held = signal(false);
  protected readonly go = computed(() => {
    if (!this.progress.started()) return { id: this.progress.next().id, label: 'Jugar' };
    const { id, label } = this.progress.next();
    return id ? { id, label } : { id: FINALE_ID, label: 'Ver el final' };
  });

  private readonly talk = createPace();
  private readonly pace = createPace();
  private scene?: Scene;
  private heldFrom = 0;
  private growing = 0;
  /** The last time the page was blocked, and the touches made meanwhile. */
  private blocked = { from: 0, to: 0 };
  private touches = 0;
  /** "Jugar" was touched with the page blocked: it goes, but late, as it would in any page. */
  private late = false;
  private left = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    // Starting over from the list, main has to introduce himself again.
    effect(() => {
      this.progress.started();
      untracked(() => void this.say(this.welcome()));
    });

    afterNextRender(() => {
      const stage = this.stage().nativeElement;
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const scene = createScene(this.sceneHost().nativeElement, calm, { bare: true });
      this.scene = scene;
      const frame = () => this.frame(scene);
      const resize = new ResizeObserver(frame);
      resize.observe(stage);
      resize.observe(this.page().nativeElement);
      frame();
      scene.hang(PRIMES_BOX, { y: HANGS_AT });
      const onTouch = (event: PointerEvent) => {
        if (this.wasBlocked(event)) this.touches++;
      };
      const onClick = (event: MouseEvent) => {
        if (!this.wasBlocked(event) || !(event.target as Element).closest('.hm-play')) return;
        event.preventDefault();
        event.stopPropagation();
        this.late = true;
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
      next: id
        ? { title: findLevel(id)?.title ?? 'El final', half: progress.stateOf(id) === 'half' }
        : null,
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
    for (const [i, line] of lines.entries()) {
      this.says.set(line);
      if (i < lines.length - 1) await this.talk.read(line);
    }
  }

  /** Main goes where the page and his words leave him room, and they go where he is. */
  private frame(scene: Scene): void {
    const stage = this.stage().nativeElement;
    const { clientWidth: w, clientHeight: h } = stage;
    if (!w || !h) return;
    const page = this.page().nativeElement;
    const above = page.offsetTop + page.offsetHeight;
    const spot = homeSpot(w, h, above, h - this.words().nativeElement.offsetTop);
    scene.frame(frameFor(w, h, spot));
    stage.style.setProperty('--k', `${spot.k}px`);
    stage.style.setProperty('--x', `${spot.x}px`);
    stage.style.setProperty('--y', `${spot.y}px`);
    stage.style.setProperty('--rope', `${spot.x + (ROPE_X - MAIN_AT.x) * spot.k}px`);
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
      this.scene?.hang({ ...PRIMES_BOX, size }, { y: HANGS_AT });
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
    this.scene?.hang(PRIMES_BOX, { y: HANGS_AT });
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
    countPrimesFor(tug.ms);
    this.blocked = { from, to: performance.now() };
    await this.pace.wait(TOUCHES_ARRIVE_MS);

    this.tugs.update((n) => n + 1);
    this.phase.set('after');
    const picked = scene.thaw();
    if (this.late) return this.goLate();
    void this.say(afterTug(this.touches, this.tugs(), tug));
    await picked;
    await this.pace.wait(NEXT_BOX_MS);
    scene.hang(PRIMES_BOX, { y: HANGS_AT });
    this.phase.set('idle');
  }

  private async goLate(): Promise<void> {
    this.late = false;
    void this.say(['Ese toque recién me llega. ¡Vamos!']);
    await this.pace.wait(LATE_MS);
    await this.router.navigate(this.link(this.go().id));
  }

  /** The event carries when it was made, even if the page got to it later. */
  private wasBlocked({ timeStamp }: Event): boolean {
    return timeStamp > this.blocked.from && timeStamp < this.blocked.to;
  }
}
