import { NgTemplateOutlet } from '@angular/common';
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
import { createLampsWorker } from '../../../../core/domain/workers/lamps.factory';
import {
  drawLamps,
  LampPalette,
  LampsCommand,
  LampSize,
  LampsReport,
} from '../../../../core/domain/workers/lamps.worker.logic';
import { WorkerLike } from '../../../../core/domain/workers/worker-like';
import { ScriptedScene } from '../story.levels';
import { Lane, longestMs, Round, secs, tapRows } from '../story.taps';
import { LevelFace } from './level-face.component';
import type { PageParts } from './level.page';
import { LAMPS } from './level.play';

const TICK_MS = 500;
/** The longest wait a bar has to show, if nothing took longer. */
const FULL_BAR_MS = 2000;
/** With a line that no touch should pass, the bars get this much of it: there it can be told. */
const LINES_IN_A_BAR = 3;
/** One turn of the clock that main moves. */
const TURN_MS = 4000;

/**
 * "Tu página": what the player's page would look like, in a window next to main. When main has
 * the box it gets iced and stops for real. What goes on being moved by another thread (the row
 * of the worker, the fan of the compositor) and the place for the finger stay above the ice.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-level-page',
  imports: [LevelFace, NgTemplateOutlet],
  template: `
    <section class="pg" aria-label="Tu página">
      <p class="top">
        <i></i><i></i><i></i> <b>{{ title() ?? 'tu página' }}</b>
      </p>
      <div class="body" [class.pp-iced]="iced()" [attr.data-scene]="scene()">
        @switch (scene()) {
          @case ('counter') {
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
            @if (sign() !== undefined) {
              <div class="sign" [class.alive]="sign() === 'css'">
                <i #spinner class="spinner" [class.by-css]="sign() === 'css'"></i>
                <span>cargando</span>
              </div>
            } @else {
              <figure>
                <div class="clock"><i #hand></i></div>
                <figcaption>
                  <span [class.is-out]="named()">reloj</span>
                  <span [class.is-out]="!named()">lo mueve main</span>
                </figcaption>
              </figure>
              <figure class="alive">
                <div class="fan">
                  <div class="blades"><i></i><i></i><i></i></div>
                </div>
                <figcaption>
                  <span [class.is-out]="named()">ventilador</span>
                  <span [class.is-out]="!named()">lo mueve el compositor</span>
                </figcaption>
              </figure>
            }
          }
          @case ('queue') {
            <button #touchMe type="button" class="touch alive" (click)="touched.emit($event)">
              Tocame
            </button>
            <ng-container [ngTemplateOutlet]="taps" />
          }
          @default {
            <ng-container [ngTemplateOutlet]="taps" />
          }
        }
      </div>
    </section>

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
  /** The line that no touch should pass, in ms. */
  readonly goal = input<number | null>(null);
  /** Who moves each thing is written under it: not before finding it out. Until then, its name. */
  readonly named = input(false);
  /** Reduced motion: what turns, turns slowly. */
  readonly calm = input(false);
  /** The button of the page was pressed. */
  readonly touched = output<MouseEvent>();
  /** One of the two clocks lit a lamp, at that hour. */
  readonly tick = output<{ lane: Lane; at: number }>();

  private readonly mainLamps = viewChild<ElementRef<HTMLCanvasElement>>('mainLamps');
  private readonly workerLamps = viewChild<ElementRef<HTMLCanvasElement>>('workerLamps');
  private readonly hand = viewChild<ElementRef<HTMLElement>>('hand');
  private readonly spinner = viewChild<ElementRef<HTMLElement>>('spinner');
  private readonly touchMe = viewChild<ElementRef<HTMLButtonElement>>('touchMe');

  protected readonly title = signal<string | null>(null);
  /** The "cargando" sign: who moves it (null: nobody yet), or undefined if it isn't there. */
  protected readonly sign = signal<'main' | 'css' | null | undefined>(undefined);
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

  /** How many workers came: more than one only if the first couldn't start. */
  protected readonly workers = signal(1);

  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private lit = 0;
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

  constructor() {
    afterNextRender(() => {
      if (this.scene() === 'counter') this.callWorker();
      if (this.scene() === 'fan') this.turn();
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
    this.sign.set(undefined);
    this.pause(false);
    this.everyMs = 0;
    clearInterval(this.timer);
    this.lit = 0;
    this.paintMain();
    this.order({ type: 'reset' });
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

  async workerReady(): Promise<boolean> {
    if (this.broke) {
      this.workers.update((n) => n + 1);
      await new Promise<void>((drawn) =>
        afterNextRender(() => drawn(), { injector: this.injector }),
      );
      this.callWorker();
    }
    return this.ready;
  }

  private callWorker(): void {
    this.worker?.terminate();
    this.resized?.disconnect();
    this.broke = false;
    const canvas = this.workerLamps()!.nativeElement;
    const worker = createLampsWorker();
    this.worker = worker;
    // Handed over, the canvas is the worker's: from here on only he can paint it.
    const given = canvas.transferControlToOffscreen?.() ?? null;
    this.paints = !!given;
    this.ready = new Promise((resolve) => {
      worker.onerror = (event) => {
        event.preventDefault();
        this.broke = true;
        resolve(false);
      };
      worker.onmessage = ({ data }: MessageEvent<LampsReport>) => {
        if (data.type === 'ready') return resolve(true);
        if (data.type === 'no-page') return this.denied?.(data.reason);
        if (!this.paints) this.paint(canvas, data.n, 'worker');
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
      else this.paint(canvas, 0, 'worker');
    });
    this.resized.observe(canvas);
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
    if (canvas) this.paint(canvas, this.lit, 'main');
  }

  private paint(canvas: HTMLCanvasElement, lit: number, lane: Lane): void {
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

  // ── The title ──
  retitle(title: string): void {
    this.title.set(title);
  }

  workerRetitles(title: string): Promise<string> {
    return new Promise((resolve) => {
      this.denied = resolve;
      this.order({ type: 'retitle', title });
    });
  }

  // ── What turns ──
  spin(by: 'main' | 'css' | null): void {
    this.sign.set(by);
  }

  /** What main moves: a turn of the hand (and of the sign, if it is his) on every frame. */
  private turn(): void {
    let last = performance.now();
    const step = (now: number) => {
      // Stopped for a while, it goes on from where it was: nobody moved it meanwhile.
      this.turned += Math.min(50, now - last);
      last = now;
      const degrees = (this.turned / TURN_MS) * 360;
      const angle = this.calm() ? Math.floor(degrees / 30) * 30 : degrees;
      this.hand()?.nativeElement.style.setProperty('transform', `rotate(${angle.toFixed(1)}deg)`);
      if (this.sign() === 'main') {
        this.spinner()?.nativeElement.style.setProperty(
          'transform',
          `rotate(${(angle * (this.calm() ? 1 : 3)).toFixed(1)}deg)`,
        );
      }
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
