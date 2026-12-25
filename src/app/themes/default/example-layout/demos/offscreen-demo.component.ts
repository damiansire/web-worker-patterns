import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Point } from '../../../../core/domain/bridge';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import {
  ClockFace,
  OffscreenCanvasDemoService,
} from '../../../../core/services/offscreen-canvas-demo.service';
import { formatTime } from '../../../../core/utils/format-time';
import { DefaultButton } from '../../primitives/default-button.component';
import { offscreenLine } from '../lesson-lines';
import { LessonStage } from '../lesson-stage.service';
import { BridgeSceneComponent } from './bridge-scene.component';

/** A clock that goes less than this without being painted did not stop for anybody. */
const FELT_MS = 100;

/**
 * Lesson 14: what a worker paints goes on with main busy, and what main has to tell it does not
 * get there. Two clocks that are the same one, and a bridge that turns.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-offscreen-demo',
  host: { class: 'e-demo-body' },
  imports: [BridgeSceneComponent, DefaultButton],
  template: `
    @if (svc.error(); as error) {
      <p class="pp-callout e-foot e-danger" role="alert">El worker falló: {{ error }}</p>
    }
    <div class="o-scene" [class.has-bridge]="svc.supported()">
      <div class="o-clock o-main">
        <button type="button" [attr.aria-label]="ofClocks()" (click)="toggle()">
          <canvas #main width="480" height="480"></canvas>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="icon()" /></svg>
        </button>
        <p>
          <b>Lo pinta main</b>
          <span>{{ said(svc.gaps()?.main) }}</span>
        </p>
      </div>
      <div class="o-clock" [class.o-alive]="svc.supported()">
        <button type="button" [attr.aria-label]="ofClocks()" (click)="toggle()">
          <canvas #worker width="480" height="480"></canvas>
          @if (!svc.error()) {
            <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="icon()" /></svg>
          }
        </button>
        <p>
          <b>{{ svc.supported() ? 'Lo pinta el worker' : 'También main' }}</b>
          <span>{{ said(svc.gaps()?.worker) }}</span>
        </p>
      </div>
      @if (svc.supported()) {
        <default-bridge-scene
          class="o-bridge"
          [goal]="svc.crossing().goal"
          [place]="svc.crossing().goal ?? svc.crossing().at"
          [hint]="hint()"
          (finger)="lead($event)"
        />
      }
    </div>
    <div class="e-two" [class.o-two]="svc.supported()">
      <default-button variant="main" [disabled]="svc.blocked()" (pressed)="svc.block()">
        Ocupar a main
      </default-button>
      @if (svc.supported()) {
        <default-button
          variant="worker"
          [disabled]="svc.blocked() || svc.error() !== null"
          (pressed)="move().act()"
        >
          {{ move().label }}
        </default-button>
      }
    </div>
  `,
  styles: `
    @use '../small' as *;

    .o-scene {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: center;
      gap: 12px;
    }
    .has-bridge {
      grid-template: 'main bridge worker' auto / minmax(0, 1fr) auto minmax(0, 1fr);
      gap: 0 20px;
    }
    .has-bridge .o-main {
      grid-area: main;
    }
    .has-bridge .o-alive {
      grid-area: worker;
    }
    /* The bridge is what makes this lesson tall: it takes the height that is left over. */
    .o-bridge {
      grid-area: bridge;
      width: min(620 * var(--e-u), 88vh - 328px);

      @include low {
        width: calc(620 * var(--e-u));
      }
    }
    .o-clock {
      display: grid;
      justify-items: center;
      gap: 0.5em;
      text-align: center;
      line-height: 1.3;
    }
    /* This one is not under the ice: whoever paints it is not busy. */
    .o-alive {
      position: relative;
      z-index: 6;
    }
    .o-clock button {
      position: relative;
      width: min(100%, 9.6em);
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: none;
      font: inherit;
      cursor: pointer;
      touch-action: manipulation;
    }
    canvas {
      display: block;
      width: 100%;
      aspect-ratio: 1;
    }
    .o-clock svg {
      position: absolute;
      right: 0;
      bottom: 0;
      width: 1.7em;
      border: 1.5px solid var(--ink);
      border-radius: 50%;
      background: var(--pp-well);
      fill: var(--ink);
    }
    .o-clock p {
      margin: 0;
    }
    b {
      display: block;
      font-weight: 800;
    }
    /* Room for what is said after: nothing moves when it arrives. */
    span {
      display: block;
      min-height: 1.3em;
    }
    /* A big monitor: the card already takes all the height there is. */
    @container e-demo (min-width: 1700px) {
      .o-bridge {
        width: calc(485 * var(--e-u));
      }
      .o-clock button {
        width: 10.5em;
      }
    }
    @container e-demo (max-width: 760px) {
      .has-bridge {
        grid-template: 'main worker' auto 'bridge bridge' auto / minmax(0, 1fr) minmax(0, 1fr);
        gap: 12px 10px;
      }
      /* With the code open there is width to spare, and the height is what is missing. */
      .o-bridge {
        justify-self: center;
        width: min(100%, max(260px, 43vh));
      }
      .has-bridge .o-clock {
        grid-template-columns: 74px minmax(0, 1fr);
        align-items: center;
        justify-items: start;
        gap: 10px;
        font-size: var(--fs-label);
        text-align: left;
      }
      .has-bridge span {
        min-height: 2.6em;
      }
      .o-clock svg {
        right: -4px;
        bottom: -3px;
      }
      /* One next to the other: the clocks, the bridge and the way out fit on a phone. */
      .o-two {
        --e-pad: 0.4em;
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @container e-demo (max-width: 310px) {
      .has-bridge .o-clock {
        grid-template-columns: 58px minmax(0, 1fr);
        gap: 8px;
      }
    }
    @include standing {
      .has-bridge {
        gap: 8px;
      }
      .has-bridge .o-clock {
        grid-template-columns: 64px minmax(0, 1fr);
      }
    }
    /* The bridge to the right, as tall as there is room for, and the clocks one over the other. */
    @include lying {
      .has-bridge {
        --bridge: min(56cqw, calc((100vh - 216px) * 1.86));
        grid-template: 'main bridge' 1fr 'worker bridge' 1fr / minmax(0, 1fr) var(--bridge);
        gap: 6px 10px;
      }
      .o-bridge {
        width: auto;
        justify-self: stretch;
      }
      .has-bridge .o-clock {
        grid-template-columns: 58px minmax(0, 1fr);
        gap: 6px;
        line-height: 1.2;
      }
    }
  `,
})
export class OffscreenDemo {
  protected readonly svc = inject(OffscreenCanvasDemoService);
  private readonly example = inject(ExampleLayoutController).example;
  private readonly main = viewChild.required<ElementRef<HTMLCanvasElement>>('main');
  private readonly worker = viewChild.required<ElementRef<HTMLCanvasElement>>('worker');
  private readonly bridge = viewChild(BridgeSceneComponent);
  /** Whether the clock of the worker went on while main was busy. Null until it is tried. */
  private readonly kept = computed(() => {
    const gaps = this.svc.gaps();
    return gaps && gaps.worker < FELT_MS;
  });
  private readonly ending = computed(() => this.svc.crossing().ending);
  private readonly hasMap = computed(() => this.svc.crossing().hasMap);
  private readonly touched = signal(false);
  /** The bridge can be touched: it is shown when it is time to cross it, and at the end. */
  protected readonly hint = computed(
    () =>
      !this.touched() &&
      !this.svc.blocked() &&
      !this.svc.error() &&
      this.svc.gaps() !== null &&
      (this.ending() === null || this.ending() === 'alone'),
  );

  /** What can be done with the walker now: one thing at a time. */
  protected readonly move = computed(() => {
    if (this.hasMap() && this.ending() === 'alone') {
      return { label: 'Sacarle el mapa', act: () => this.svc.giveMap(false) };
    }
    if (!this.hasMap() && this.ending() === 'fell') {
      return { label: 'Darle el mapa', act: () => this.svc.giveMap(true) };
    }
    return { label: 'Que cruce', act: () => this.svc.cross() };
  });

  protected readonly ofClocks = computed(() =>
    this.svc.running() ? 'Frenar los relojes' : 'Que anden los relojes',
  );
  protected readonly icon = computed(() =>
    this.svc.running() ? 'M8 7h2.6v10H8zM13.4 7H16v10h-2.6z' : 'M9.5 7l7.5 5-7.5 5z',
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.svc.close());
    afterNextRender(() => {
      const example = this.example();
      if (!example) return;
      this.svc.open(
        example,
        face(this.main().nativeElement, '--pp-peach-2'),
        face(this.worker().nativeElement, this.svc.supported() ? '--pp-violet-2' : '--pp-peach-2'),
        this.bridge()?.scene(),
      );
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.svc.run();
    });
    inject(LessonStage).play({
      photo: 'beach',
      line: () =>
        offscreenLine({
          supported: this.svc.supported(),
          failed: this.svc.error() !== null,
          blocked: this.svc.blocked(),
          sent: this.svc.crossing().goal !== null,
          finger: this.svc.crossing().byFinger,
          late: this.svc.crossing().late,
          touched: this.touched(),
          hasMap: this.hasMap(),
          ending: this.ending(),
          kept: this.kept(),
          again: this.svc.crossing().trip > 0,
        }),
      // Where a worker cannot paint nobody crosses anything: having tried is enough.
      done: () => this.ending() === 'alone' || (!this.svc.supported() && this.svc.gaps() !== null),
      mission: () => (this.svc.supported() ? null : 'Ocupá a main y mirá'),
      stuck: () => this.svc.blocked(),
      // The worker is not on the edge: he is the one on the bridge.
      workers: () => [],
    });
  }

  protected lead({ at, since }: { at: Point; since: number }): void {
    this.touched.set(true);
    this.svc.lead(at, since);
  }

  protected toggle(): void {
    if (this.svc.running()) this.svc.pause();
    else this.svc.run();
  }

  /** What is said of a clock once main was busy. */
  protected said(gapMs: number | undefined): string {
    if (gapMs === undefined) return '';
    return gapMs < FELT_MS ? 'No paró.' : `Se paró ${formatTime(gapMs)}.`;
  }
}

/** A worker cannot read the CSS of the page: the colors go already resolved. */
function face(canvas: HTMLCanvasElement, hand: string): ClockFace {
  const css = getComputedStyle(canvas);
  const color = (name: string) => css.getPropertyValue(name).trim();
  return { canvas, palette: { face: '#fffdf9', ink: color('--ink'), hand: color(hand) } };
}
