import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import {
  ClockFace,
  OffscreenCanvasDemoService,
} from '../../../../core/services/offscreen-canvas-demo.service';
import { formatTime } from '../../../../core/utils/format-time';
import { DefaultButton } from '../../primitives/default-button.component';
import { offscreenLine } from '../lesson-lines';
import { LessonStage } from '../lesson-stage.service';

/** A clock that goes less than this without being painted did not stop for anybody. */
const FELT_MS = 100;

/** Lesson 14: two clocks that are the same one, painted by main and by a worker. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-offscreen-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton],
  template: `
    @if (svc.error(); as error) {
      <p class="pp-callout e-foot e-danger" role="alert">El worker falló: {{ error }}</p>
    }
    <div class="k-clocks">
      <figure>
        <canvas #main width="480" height="480" role="img" aria-label="Reloj de main"></canvas>
        <figcaption>
          <b>Lo pinta main</b>
          <span>{{ said(svc.gaps()?.main) }}</span>
        </figcaption>
      </figure>
      <figure [class.k-alive]="svc.supported()">
        <canvas #worker width="480" height="480" role="img" aria-label="Reloj del worker"></canvas>
        <figcaption>
          <b>{{ svc.supported() ? 'Lo pinta el worker' : 'También lo pinta main' }}</b>
          <span>{{ said(svc.gaps()?.worker) }}</span>
        </figcaption>
      </figure>
    </div>
    <div class="e-two">
      <default-button
        variant="main"
        [disabled]="svc.blocked() || !svc.running()"
        (pressed)="svc.block()"
      >
        Ocupar a main
      </default-button>
      <default-button (pressed)="svc.running() ? svc.pause() : svc.run()">
        {{ svc.running() ? 'Frenar los relojes' : 'Que anden los relojes' }}
      </default-button>
    </div>
  `,
  styles: `
    .k-clocks {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    figure {
      display: flex;
      align-items: center;
      gap: 0.4em 1.2em;
      margin: 0;
    }
    /* This one is not under the ice: whoever paints it is not busy. */
    .k-alive {
      position: relative;
      z-index: 6;
    }
    canvas {
      flex: 0 1 11.5em;
      min-width: 0;
      width: 0;
      aspect-ratio: 1;
    }
    figcaption {
      display: grid;
      gap: 0.2em;
      line-height: 1.3;
    }
    b {
      font-weight: 800;
    }
    /* Room for what is said after: nothing moves when it arrives. */
    span {
      min-height: 1.3em;
    }
    @container e-demo (max-width: 760px) {
      figure {
        flex-direction: column;
        text-align: center;
      }
      canvas {
        flex: none;
        width: min(100%, 11.5em);
      }
      span {
        min-height: 2.6em;
      }
    }
  `,
})
export class OffscreenDemo {
  protected readonly svc = inject(OffscreenCanvasDemoService);
  private readonly example = inject(ExampleLayoutController).example;
  private readonly main = viewChild.required<ElementRef<HTMLCanvasElement>>('main');
  private readonly worker = viewChild.required<ElementRef<HTMLCanvasElement>>('worker');
  /** Whether the clock of the worker went on while main was busy. Null until it is tried. */
  private readonly kept = computed(() => {
    const gaps = this.svc.gaps();
    return gaps && gaps.worker < FELT_MS;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.svc.close());
    afterNextRender(() => {
      const example = this.example();
      if (!example) return;
      this.svc.open(
        example,
        face(this.main().nativeElement, '--pp-peach-2'),
        face(this.worker().nativeElement, '--pp-violet-2'),
      );
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.svc.run();
    });
    inject(LessonStage).play({
      line: () =>
        offscreenLine({
          supported: this.svc.supported(),
          running: this.svc.running(),
          blocked: this.svc.blocked(),
          kept: this.kept(),
        }),
      // Where a worker cannot paint there is no clock that goes on: having tried is enough.
      done: () => this.kept() === true || (!this.svc.supported() && this.svc.gaps() !== null),
      stuck: () => this.svc.blocked(),
    });
  }

  /** What is said of a clock once main was busy. */
  protected said(gapMs: number | undefined): string {
    if (gapMs === undefined) return '';
    return gapMs < FELT_MS ? 'No dejó de pintar.' : `Estuvo ${formatTime(gapMs)} sin pintar.`;
  }
}

/** A worker cannot read the CSS of the page: the colors go already resolved. */
function face(canvas: HTMLCanvasElement, hand: string): ClockFace {
  const css = getComputedStyle(canvas);
  const color = (name: string) => css.getPropertyValue(name).trim();
  return { canvas, palette: { face: '#fffdf9', ink: color('--ink'), hand: color(hand) } };
}
