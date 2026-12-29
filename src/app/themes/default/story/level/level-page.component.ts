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
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { createLampsWorker } from '../../../../core/domain/workers/lamps.factory';
import {
  drawLamps,
  LampPalette,
  LampsCommand,
  LampSize,
  LampsReport,
  PageChange,
} from '../../../../core/domain/workers/lamps.worker.logic';
import { PhotoJob, Strip } from '../../../../core/domain/workers/photo.worker.logic';
import { WorkerLike } from '../../../../core/domain/workers/worker-like';
import { Photo } from '../photo/photo.component';
import { ScriptedScene } from '../story.levels';
import { LAMPS, Lane, longestMs, Round, secs, tapRows } from '../story.taps';
import { LevelFace } from './level-face.component';
import { LevelStrip, SLID_PX } from './level-strip.component';
import type { Animated, Movers, PageParts, Restless, Thing } from './level.page';
import { Choice, Sheet } from './level.play';

const TICK_MS = 500;
/** The longest wait a bar has to show, if nothing took longer. */
const FULL_BAR_MS = 2000;
/** With a line that no touch should pass, the bars get this much of it: there it can be told. */
const LINES_IN_A_BAR = 3;
/** One turn of the clock that main moves. */
const TURN_MS = 4000;
/** From one beat of the heart to the next, as in `beat` (`level-page.component.scss`). */
const BEAT_MS = 1100;
/** What the ring takes besides the job: the two frames before it, and what comes right after. */
const AROUND_MS = 90;
/** What each one changes, under its name: some work on what is painted, and some don't. */
const DOES: Readonly<Record<Animated, string>> = {
  width: 'cambia el ancho',
  left: 'cambia el lugar',
  transform: 'estira lo pintado',
  opacity: 'aclara lo pintado',
};
/** How big it is `at` some point of a beat, from 0 to 1: it goes up twice, and rests. */
function beating(at: number): number {
  const bump = (from: number, high: number) =>
    at > from && at < from + 0.3 ? high * Math.sin(((at - from) / 0.3) * Math.PI) ** 2 : 0;
  return 1 + bump(0, 0.2) + bump(0.3, 0.13);
}
/** A finger that points, for the hint. */
const FINGER =
  'M9 17V4.6a2.6 2.6 0 0 1 5.2 0V13l5.6 1.5c1.6.4 2.5 1.7 2.3 3.3l-.9 6.2c-.3 1.9-1.5 3-3.4 3h-5.6c-1.3 0-2.3-.5-3.1-1.5L4 19.2c-.8-1-.6-2.2.3-3 .9-.7 2-.6 2.9.2Z';

/**
 * "Tu página": what the player's page would look like, in a window next to main. When main has
 * the box it gets iced and stops for real. What goes on being moved by another thread (the row
 * of the worker; the fan, the strip and the ring of the compositor) and the place for the finger
 * stay above the ice.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-level-page',
  host: { '(click)': 'pick($event)' },
  imports: [LevelFace, LevelStrip, NgTemplateOutlet, Photo],
  template: `
    <section class="pg" aria-label="Tu página" tabindex="-1">
      <p class="top">
        <i></i><i></i><i></i> <b>{{ title() ?? 'tu página' }}</b>
        @if (ring(); as ms) {
          <span class="ring" aria-hidden="true" [style.--back]="ms + aroundMs + 'ms'">
            <span></span><span></span>
          </span>
        }
      </p>
      <div class="body" [class.pp-iced]="iced()" [attr.data-scene]="scene()">
        @switch (scene()) {
          @case ('counter') {
            @if (background(); as color) {
              <i class="painted" [style.background]="color"></i>
            }
            <div class="lamps">
              <default-level-face who="main" />
              <canvas #mainLamps role="img" aria-label="Las luces de main"></canvas>
            </div>
            <div class="lamps alive">
              <default-level-face who="worker" />
              <!-- One canvas per worker: once given to him, it can't be taken back. -->
              @for (worker of [workers()]; track worker) {
                <canvas #workerLamps role="img" aria-label="Las luces del worker"></canvas>
              }
            </div>
          }
          @case ('fan') {
            @if (bars(); as bars) {
              <div class="bars">
                @for (bar of bars; track bar) {
                  <div class="bar" [class.alive]="bar === 'transform' || bar === 'opacity'">
                    <span
                      ><code>{{ bar }}</code> <small>{{ does[bar] }}</small></span
                    >
                    <div class="fills" [attr.data-by]="bar"><i></i></div>
                  </div>
                }
              </div>
            } @else if (restless(); as thing) {
              <div class="sign" [class.alive]="thing.by === 'css'">
                @if (thing.what === 'heart') {
                  <i #restless class="heart" [class.by-css]="thing.by === 'css'">
                    <svg viewBox="-22 -24 44 40" aria-hidden="true">
                      <path
                        d="M0 12C-17 -1 -20 -10 -15 -17C-11 -22 -3 -21 0 -14C3 -21 11 -22 15 -17C20 -10 17 -1 0 12Z"
                      />
                    </svg>
                  </i>
                } @else {
                  <i #restless class="spinner" [class.by-css]="thing.by === 'css'"></i>
                  <span>cargando</span>
                }
              </div>
            } @else {
              @for (thing of things; track thing.id) {
                <figure
                  class="thing"
                  [class.alive]="!isMains(thing.id)"
                  [class.is-pick]="pickOf(thing.id)"
                  [class.is-bet]="bet() === thing.id"
                  [attr.data-thing]="thing.id"
                >
                  <div class="shows">
                    @switch (thing.id) {
                      @case ('clock') {
                        <div class="clock">
                          <i #hand [class.by-css]="!isMains('clock')"></i>
                        </div>
                      }
                      @case ('fan') {
                        <div class="fan">
                          <div #blades class="blades" [class.by-css]="!isMains('fan')">
                            <i></i><i></i><i></i>
                          </div>
                        </div>
                      }
                      @case ('strip') {
                        <default-level-strip />
                        @if (showsHow()) {
                          <span class="how" aria-hidden="true">
                            <i></i>
                            <svg viewBox="0 0 26 30"><path [attr.d]="finger" /></svg>
                          </span>
                        }
                      }
                    }
                  </div>
                  <figcaption>
                    @if (pickOf(thing.id)) {
                      @if (moverOf(thing.id); as mover) {
                        <button type="button" class="mover">
                          <span class="lv-sr">{{ thing.name }}, con</span> {{ mover }}
                        </button>
                      } @else {
                        <button type="button" class="says">{{ thing.name }}</button>
                      }
                    } @else if (credits()[thing.id]; as who) {
                      <default-level-face [who]="who" />
                      <span class="lv-sr">
                        {{ thing.name }}: de eso se ocupa
                        {{ who === 'main' ? 'main' : 'el compositor' }}
                      </span>
                    } @else if (moverOf(thing.id); as mover) {
                      <span class="mover">{{ mover }}</span>
                    } @else {
                      <span class="says">{{ bet() === thing.id ? 'tu apuesta' : thing.name }}</span>
                    }
                  </figcaption>
                </figure>
              }
            }
          }
          @case ('queue') {
            <ng-container [ngTemplateOutlet]="album" />
            <button #touchMe type="button" class="touch alive" (click)="touched.emit($event)">
              Tocame
            </button>
            <ng-container [ngTemplateOutlet]="taps" />
          }
          @default {
            <ng-container [ngTemplateOutlet]="album" />
          }
        }
      </div>
    </section>

    <!-- What comes in the boxes: as it came, and as it is being left. -->
    <ng-template #album>
      <div class="album" [style.--n]="sheets().length">
        @for (sheet of sheets(); track sheet.id) {
          <figure class="sheet" [class.alive]="sheet.by === 'worker'">
            @if (sheet.job === 'list') {
              <ol class="names" aria-label="Una lista de nombres">
                @for (name of sheet.list ?? jumbled; track $index) {
                  <li>{{ name }}</li>
                }
              </ol>
            } @else {
              <default-photo [picture]="sheet.job" [fixed]="!!sheet.fixed" />
            }
            @if (sheet.by; as who) {
              <default-level-face [who]="who" />
            }
          </figure>
        }
      </div>
    </ng-template>

    <!-- One bar per touch, as long as it waited. -->
    <ng-template #taps>
      <ol
        class="taps"
        [attr.aria-label]="'Tus toques y lo que esperaron' + (line() ? '. La raya: ' + line() : '')"
        [class.has-goal]="line()"
        [style.--goal]="goalShare"
      >
        @if (line(); as text) {
          <li class="goal" aria-hidden="true">
            <b>{{ text }}</b>
          </li>
        }
        @for (row of rows().rows; track $index) {
          <li [style.--share]="row.share" [style.--i]="$index">
            <b class="n">{{ row.n }}</b>
            <i class="wait"></i>
            <span>{{ row.text }}</span>
          </li>
        } @empty {
          <li class="none">Acá van tus toques.</li>
        }
        @if (rows().more; as more) {
          <li class="more">y {{ more }} más</li>
        }
      </ol>
    </ng-template>
  `,
  styleUrl: './level-page.component.scss',
})
export class LevelPage implements PageParts {
  readonly scene = input.required<ScriptedScene>();
  /** The page doesn't answer. */
  readonly iced = input(false);
  /** The round whose touches are shown. */
  readonly round = input<Round | null>(null);
  /** The jobs that are on it. */
  readonly sheets = input<readonly Sheet[]>([]);
  /** The line that no touch should pass, in ms. */
  readonly goal = input<number | null>(null);
  /** Meanwhile, how long main is going to be away, in ms. */
  readonly ring = input<number | null>(null);
  /** The answers that are things of the page: touching one is choosing it. */
  readonly picks = input<readonly Choice[]>([]);
  /** Reduced motion: what turns, turns slowly. */
  readonly calm = input(false);
  /** One of the `picks` was touched. */
  readonly picked = output<{ choice: Choice; event: MouseEvent }>();
  /** The button of the page was pressed. */
  readonly touched = output<MouseEvent>();
  /** One of the two clocks lit a lamp, at that hour. */
  readonly tick = output<{ lane: Lane; at: number }>();

  private readonly mainLamps = viewChild<ElementRef<HTMLCanvasElement>>('mainLamps');
  private readonly workerLamps = viewChild<ElementRef<HTMLCanvasElement>>('workerLamps');
  private readonly hand = viewChild<ElementRef<HTMLElement>>('hand');
  private readonly blades = viewChild<ElementRef<HTMLElement>>('blades');
  private readonly restlessEl = viewChild<ElementRef<HTMLElement>>('restless');
  private readonly touchMe = viewChild<ElementRef<HTMLButtonElement>>('touchMe');
  private readonly strip = viewChild(LevelStrip);
  private readonly photos = viewChildren(Photo);

  /** The list, before anybody sorts it. */
  protected readonly jumbled = ['Zárate', 'Gómez', 'Acosta'];
  protected readonly title = signal<string | null>(null);
  protected readonly background = signal<string | null>(null);
  /** What can't stop, if it is there, and who moves it. Nobody does until it is asked. */
  protected readonly restless = signal<{ what: Restless; by: 'main' | 'css' | null } | null>(null);
  protected readonly rows = computed(() => {
    const round = this.round();
    if (!round) return { rows: [], more: 0 };
    const goal = this.goal();
    // What the line says takes the room of one.
    if (goal) return tapRows(round, goal * LINES_IN_A_BAR, 4);
    return tapRows(round, Math.max(FULL_BAR_MS, longestMs(round)));
  });
  /** What the line says, and where it goes. */
  protected readonly line = computed(() => {
    const goal = this.goal();
    return goal ? secs(goal) : null;
  });
  protected readonly goalShare = 1 / LINES_IN_A_BAR;
  protected readonly aroundMs = AROUND_MS;

  // ── What moves in "Lo que no se congela" ──
  protected readonly things: readonly { id: Thing; name: string }[] = [
    { id: 'clock', name: 'reloj' },
    { id: 'fan', name: 'ventilador' },
    { id: 'strip', name: 'tira' },
  ];
  /** How the first two are moved, once it is told: the clock is main's until then. */
  private readonly movers = signal<Movers | null>(null);
  protected readonly bars = signal<readonly Animated[] | null>(null);
  protected readonly does = DOES;
  /** The one you said was going to stop. */
  protected readonly bet = signal<Thing | null>(null);
  /** Who moves each one. Until it is found out, all there is under it is its name. */
  protected readonly credits = signal<Partial<Record<Thing, 'main' | 'compositor'>>>({});
  /** With the wheel or with the finger: it is shown until it is slid, or it is all over. */
  protected readonly showsHow = computed(
    () => !this.picks().length && !this.credits().clock && !this.strip()?.moved(),
  );
  protected readonly finger = FINGER;
  /** Where the strip was when the page got iced, and how far from there when it answered again. */
  private icedAt = 0;
  private slidPx = 0;

  /** How many workers came: more than one if the first couldn't start, or was left halfway. */
  protected readonly workers = signal(1);

  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private lit = 0;
  /** How many the worker has lit, for a browser where he can't paint them himself. */
  private hisLit = 0;
  private everyMs = 0;
  private timer = 0;
  private frame = 0;
  private turned = 0;
  private worker: WorkerLike | null = null;
  private resized: ResizeObserver | null = null;
  private ready: Promise<boolean> = Promise.resolve(false);
  private broke = false;
  private paints = false;
  private denied: ((reason: string) => void) | null = null;
  /** He has a heavy job: he doesn't hear anything until he is done. */
  private worked: ((done: boolean) => void) | null = null;

  constructor() {
    afterNextRender(() => {
      if (this.scene() === 'counter') this.ready = this.callWorker();
      if (this.scene() === 'fan') this.turn();
    });
    effect(() => {
      const iced = this.iced();
      const at = untracked(this.strip)?.at() ?? 0;
      if (iced) this.icedAt = at;
      else this.slidPx = Math.abs(at - this.icedAt);
    });
    inject(DestroyRef).onDestroy(() => {
      clearInterval(this.timer);
      cancelAnimationFrame(this.frame);
      this.resized?.disconnect();
      this.worker?.terminate();
    });
  }

  get workerPaints(): boolean {
    return this.paints;
  }

  /** Back to how it was when the level opened. */
  reset(): void {
    this.title.set(null);
    this.background.set(null);
    this.restless.set(null);
    this.movers.set(null);
    this.bars.set(null);
    this.bet.set(null);
    this.credits.set({});
    this.strip()?.rewind();
    this.pause(false);
    this.everyMs = 0;
    clearInterval(this.timer);
    this.lit = 0;
    this.paintMain();
    this.paintHis(0);
    if (this.worked) {
      // In the middle of a job he would get to this too late: another one comes in his place.
      this.worker?.terminate();
      this.worked = null;
      this.ready = this.callAnother();
    } else this.order({ type: 'reset' });
  }

  // ── The photos ──
  paint(strip: Strip, sheet: number): void {
    this.photoOf(sheet)?.paint(strip);
  }

  lend(sheet: number): OffscreenCanvas | null {
    return this.photoOf(sheet)?.lend() ?? null;
  }

  keep(painted: readonly Strip[], sheet: number): void {
    this.photoOf(sheet)?.keep(painted);
  }

  /** The list never comes with a photo beside it: the ones on the page are as many as the sheets. */
  private photoOf(sheet: number): Photo | undefined {
    return this.photos()[this.sheets().findIndex(({ id }) => id === sheet)];
  }

  /** For the keyboard: with main busy, the focus is already where it has to be. */
  focusButton(): void {
    this.touchMe()?.nativeElement.focus({ preventScroll: true });
  }

  // ── The lamps: one row per thread, each with its own setInterval ──
  startLamps(): void {
    this.lit = 0;
    this.everyMs = TICK_MS;
    this.paintMain();
    this.paintHis(0);
    this.order({ type: 'start', everyMs: TICK_MS });
    this.runMain();
  }

  private runMain(): void {
    clearInterval(this.timer);
    if (!this.everyMs || this.lit >= LAMPS) return;
    this.timer = window.setInterval(() => {
      this.lit += 1;
      this.paintMain();
      this.tick.emit({ lane: 'main', at: performance.now() });
      if (this.lit >= LAMPS) clearInterval(this.timer);
    }, this.everyMs);
  }

  workerReady(): Promise<boolean> {
    if (this.broke) this.ready = this.callAnother();
    return this.ready;
  }

  /** With a canvas of his own: the other one's can't be given twice. */
  private async callAnother(): Promise<boolean> {
    this.broke = false;
    this.workers.update((n) => n + 1);
    await new Promise<void>((drawn) => afterNextRender(() => drawn(), { injector: this.injector }));
    return this.callWorker();
  }

  /** Resolves when he is there, or false if he couldn't start. */
  private callWorker(): Promise<boolean> {
    this.worker?.terminate();
    this.resized?.disconnect();
    const canvas = this.workerLamps()!.nativeElement;
    const worker = createLampsWorker();
    this.worker = worker;
    // Handed over, the canvas is the worker's: from here on only he can paint it.
    const given = canvas.transferControlToOffscreen?.() ?? null;
    this.paints = !!given;
    const ready = new Promise<boolean>((resolve) => {
      worker.onerror = (event) => {
        event.preventDefault();
        this.broke = true;
        resolve(false);
        this.worked?.(false);
      };
      worker.onmessage = ({ data }: MessageEvent<LampsReport>) => {
        if (data.type === 'ready') return resolve(true);
        if (data.type === 'no-page') return this.denied?.(data.reason);
        if (data.type === 'worked') return this.worked?.(true);
        this.paintHis(data.n);
        this.tick.emit({ lane: 'worker', at: data.at - performance.timeOrigin });
      };
    });
    const size = this.sizeOf(canvas);
    worker.postMessage(
      { type: 'init', canvas: given, size, palette: this.palette('worker'), total: LAMPS },
      given ? [given] : [],
    );
    this.resized = new ResizeObserver(() => {
      this.paintMain();
      if (this.paints) this.order({ type: 'resize', size: this.sizeOf(canvas) });
      else this.paintHis();
    });
    this.resized.observe(canvas);
    return ready;
  }

  private order(command: LampsCommand): void {
    this.worker?.postMessage(command);
  }

  private sizeOf(canvas: HTMLCanvasElement): LampSize {
    const { width, height } = canvas.getBoundingClientRect();
    const dpr = Math.min(3, devicePixelRatio || 1);
    return {
      width: Math.max(1, Math.round(width * dpr)),
      height: Math.max(1, Math.round(height * dpr)),
    };
  }

  private paintMain(): void {
    const canvas = this.mainLamps()?.nativeElement;
    if (canvas) this.light(canvas, this.lit, 'main');
  }

  /** With no canvas of his own, main paints for him what he tells. */
  private paintHis(lit = this.hisLit): void {
    this.hisLit = lit;
    const canvas = this.workerLamps()?.nativeElement;
    // Before he comes nobody knows, and a canvas that was painted can't be handed over.
    if (canvas && this.worker && !this.paints) this.light(canvas, lit, 'worker');
  }

  private light(canvas: HTMLCanvasElement, lit: number, lane: Lane): void {
    const size = this.sizeOf(canvas);
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext('2d');
    if (ctx) drawLamps(ctx, lit, LAMPS, size, this.palette(lane));
  }

  /** The worker has no CSS: he gets his colors already read. */
  private palette(lane: Lane): LampPalette {
    const css = getComputedStyle(this.host.nativeElement);
    const color = (name: string) => css.getPropertyValue(name).trim();
    const [on, glow] =
      lane === 'main' ? ['--thread-main', '--pp-peach'] : ['--thread-worker', '--pp-violet'];
    return { on: color(on), glow: color(glow), off: color('--pp-well'), ink: color('--ink') };
  }

  async workerWorks(job: PhotoJob): Promise<boolean> {
    const done = await new Promise<boolean>((resolve) => {
      this.worked = resolve;
      this.order({ type: 'work', job });
    });
    this.worked = null;
    return done;
  }

  // ── The title and the background ──
  change(what: PageChange): void {
    if (what.type === 'retitle') this.title.set(what.title);
    else this.background.set(what.color);
  }

  workerChanges(what: PageChange): Promise<string> {
    return new Promise((resolve) => {
      this.denied = resolve;
      this.order(what);
    });
  }

  // ── What moves ──
  protected pickOf(thing: Thing): Choice | undefined {
    return this.picks().find((choice) => choice.thing === thing);
  }

  /** Wherever a thing is touched, and not only on its button: that is a small target for a finger. */
  protected pick(event: MouseEvent): void {
    const touched = (event.target as Element).closest<HTMLElement>('.thing.is-pick');
    const choice = touched && this.pickOf(touched.dataset['thing'] as Thing);
    if (!choice?.thing) return;
    this.bet.set(choice.thing);
    this.picked.emit({ choice, event });
  }

  credit(thing: Thing, by: 'main' | 'compositor'): void {
    this.credits.update((credits) => ({ ...credits, [thing]: by }));
  }

  forgetBet(): void {
    this.bet.set(null);
  }

  slid(): boolean {
    return this.slidPx > SLID_PX;
  }

  spin(by: 'main' | 'css' | null, what: Restless = 'sign'): void {
    this.restless.set({ what, by });
  }

  drive(movers: Movers): void {
    this.movers.set(movers);
  }

  load(bars: readonly Animated[]): void {
    this.bars.set(bars);
  }

  protected moverOf(thing: Thing): string | undefined {
    return thing === 'strip' ? undefined : this.movers()?.[thing];
  }

  protected isMains(thing: Thing): boolean {
    return (this.moverOf(thing) ?? (thing === 'clock' ? 'JavaScript' : 'CSS')) === 'JavaScript';
  }

  /** What main moves, on every frame: the hand of the clock, or whatever is his by now. */
  private turn(): void {
    let last = performance.now();
    const step = (now: number) => {
      // Stopped for a while, it goes on from where it was: nobody moved it meanwhile.
      this.turned += Math.min(50, now - last);
      last = now;
      const degrees = (this.turned / TURN_MS) * 360;
      const angle = this.calm() ? Math.floor(degrees / 30) * 30 : degrees;
      const moves = (what: ElementRef<HTMLElement> | undefined, how: string) =>
        what?.nativeElement.style.setProperty('transform', how);
      const rotate = (what: ElementRef<HTMLElement> | undefined, times: number) =>
        moves(what, `rotate(${(angle * (this.calm() ? 1 : times)).toFixed(1)}deg)`);
      if (this.isMains('clock')) rotate(this.hand(), 1);
      if (this.isMains('fan')) rotate(this.blades(), 3);
      const thing = this.restless();
      if (thing?.by === 'main' && thing.what === 'heart') {
        const at = (this.turned / (this.calm() ? 3 * BEAT_MS : BEAT_MS)) % 1;
        moves(this.restlessEl(), `scale(${beating(at).toFixed(3)})`);
      } else if (thing?.by === 'main') rotate(this.restlessEl(), 3);
      this.frame = requestAnimationFrame(step);
    };
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(step);
  }

  pause(on: boolean): void {
    this.host.nativeElement.classList.toggle('is-paused', on);
    if (this.scene() === 'fan') {
      cancelAnimationFrame(this.frame);
      if (!on) this.turn();
    }
    if (this.scene() === 'counter') {
      this.order({ type: 'hold', on });
      if (on) clearInterval(this.timer);
      else this.runMain();
    }
  }
}
