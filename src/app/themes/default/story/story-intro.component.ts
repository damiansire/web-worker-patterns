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
} from '@angular/core';
import { RouterLink } from '@angular/router';
import gsap from 'gsap';
import { ThemeService } from '../../../theming/theme.service';
import { MAIN_BODY } from './scene/scene.art';
import { spring, stepSprings } from './scene/scene.physics';
import { StoryProgress } from './story-progress.service';
import {
  advance,
  arrive,
  clampStep,
  emptyLoop,
  emptyTrace,
  formatMs,
  hiddenInQueue,
  INTRO_STEPS,
  IntroTask,
  IntroTaskKind,
  isFrozen,
  MainLoop,
  MainTrace,
  nextStep,
  PAINT_PHASES,
  PaintPhase,
  paintPhaseAt,
  TASK_MS,
  progressOf,
  TraceKind,
  traceEnd,
  tracePrune,
  traceStart,
  traceStop,
} from './story.intro.logic';
import { INTRO_ID, levelCrumb, LEVELS, nextLevel } from './story.levels';

interface Pt {
  x: number;
  y: number;
}

/**
 * Dónde va cada cosa del dibujo, en unidades del viewBox. El dibujo vive en la
 * tarjeta del escenario y hay dos trazados para llenarla: `wide` (tarjeta
 * apaisada: main a la izquierda, lo demás a la derecha) y `tall` (tarjeta casi
 * cuadrada, la del celular: la ventanita arriba, main abajo y todo más junto),
 * para que en un celular se lea grande.
 */
interface Layout {
  view: { w: number; h: number };
  /** La línea del horizonte: arriba la pared, abajo el piso. */
  floor: number;
  /** Los pies de main y su escala. */
  main: Pt & { s: number };
  /** Lo que main tiene entre manos: arriba de su corona. */
  held: Pt;
  /** El cartelito con las tareas que ya hizo. */
  done: Pt;
  /** La primera tarjeta de la fila, cuánto se corre cada una y cuántas entran. */
  queue: Pt & { step: number; slots: number };
  /** La hoja del código: en reposo y cuando main la lee. */
  code: { home: Pt; run: Pt };
  /** La esquina de la ventanita del navegador (mide 420 x 262 antes de `props`). */
  win: Pt;
  /** La escala de la ventanita y del bloque de la tarea larga. */
  props: number;
  /** El ovillo del primer paso y el cartel del hilo. */
  yarn: Pt;
  plate: Pt;
  /** Las cuatro tareas de main, en el paso final. */
  jobs: readonly Pt[];
  /** Dónde habla main: sobre su cabeza, o al costado si ahí tiene una tarea. */
  say: Pt;
  sayBusy: Pt;
}

const LAYOUTS: Record<'wide' | 'tall', Layout> = {
  wide: {
    view: { w: 900, h: 560 },
    floor: 424,
    main: { x: 220, y: 486, s: 0.92 },
    held: { x: 226, y: 180 },
    done: { x: 378, y: 196 },
    queue: { x: 424, y: 474, step: 88, slots: 5 },
    code: { home: { x: 660, y: 240 }, run: { x: 560, y: 240 } },
    win: { x: 452, y: 70 },
    props: 1,
    yarn: { x: 450, y: 474 },
    plate: { x: 650, y: 474 },
    jobs: [
      { x: 450, y: 300 },
      { x: 570, y: 170 },
      { x: 700, y: 300 },
      { x: 820, y: 170 },
    ],
    say: { x: 250, y: 200 },
    sayBusy: { x: 300, y: 62 },
  },
  tall: {
    view: { w: 560, h: 600 },
    floor: 482,
    main: { x: 116, y: 538, s: 0.62 },
    held: { x: 120, y: 306 },
    done: { x: 258, y: 392 },
    queue: { x: 268, y: 530, step: 86, slots: 3 },
    code: { home: { x: 392, y: 124 }, run: { x: 310, y: 176 } },
    win: { x: 112, y: 10 },
    props: 0.8,
    yarn: { x: 300, y: 528 },
    plate: { x: 420, y: 446 },
    jobs: [
      { x: 90, y: 170 },
      { x: 220, y: 80 },
      { x: 350, y: 170 },
      { x: 480, y: 80 },
    ],
    say: { x: 190, y: 326 },
    sayBusy: { x: 330, y: 262 },
  },
};

/** El nivel de entrada en la historia: de acá salen su nombre y dónde está. */
const INTRO = LEVELS.find((l) => l.id === INTRO_ID)!;

/** Qué es cada pedazo de una línea de código: le da su color en la hoja. */
type CodeTokenKind = 'kw' | 'var' | 'op' | 'num' | 'obj' | 'prop' | 'fn' | 'str' | 'punct';
type CodeToken = readonly [kind: CodeTokenKind, text: string];

/** El código de app.js, ya cortado en pedazos con color. */
const CODE_LINES: readonly (readonly CodeToken[])[] = [
  [
    ['kw', 'let'],
    ['op', ' '],
    ['var', 'likes'],
    ['op', ' = '],
    ['num', '0'],
  ],
  [
    ['var', 'likes'],
    ['op', ' = '],
    ['var', 'likes'],
    ['op', ' + '],
    ['num', '1'],
  ],
  [
    ['obj', 'corazon'],
    ['punct', '.'],
    ['prop', 'texto'],
    ['op', ' = '],
    ['var', 'likes'],
  ],
  [
    ['obj', 'console'],
    ['punct', '.'],
    ['fn', 'log'],
    ['punct', '('],
    ['str', "'listo'"],
    ['punct', ')'],
  ],
];
const LINE_MS = 650;
/** Cuánto se ve en la línea de main que atendió un saludo (estirado: de verdad es un instante). */
const HELLO_MS = 300;
const PHASE_LABEL: Record<PaintPhase, string> = {
  style: 'estilo',
  layout: 'layout',
  paint: 'paint',
};

/** Una caja en la ventanita, en coordenadas de la ventanita. */
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}
/** Las cajas que se turnan en el paso de pintar. */
const BOXES: readonly Box[] = [
  { x: 50, y: 82, w: 110, h: 90, color: 'var(--in-coral)' },
  { x: 200, y: 122, w: 160, h: 110, color: 'var(--in-sky)' },
  { x: 80, y: 142, w: 220, h: 80, color: 'var(--in-leaf)' },
  { x: 236, y: 64, w: 90, h: 150, color: 'var(--in-gold)' },
];

const POKES = ['¡hola!', '¡jiji!', '¡boing!', '¡cosquillas!'];
/** El ícono de cada tarea: un trazo de tinta, en una caja de 24 centrada en el origen. */
const KIND_ICON: Record<IntroTaskKind, string> = {
  click: 'M-6 -10V7L-1.5 3L2 10.5L5 9L1.6 2H8Z',
  key: 'M-10 -7H10Q12 -7 12 -5V5Q12 7 10 7H-10Q-12 7 -12 5V-5Q-12 -7 -10 -7ZM-7 -2H-6.9M-2.3 -2H-2.2M2.3 -2H2.4M7 -2H7.1M-5 3H5',
  timer: 'M-9 2A9 9 0 1 0 9 2A9 9 0 1 0 -9 2ZM0 -3V2L3.5 4M-3 -10H3M0 -10V-7',
  message: 'M-11 -7H11V7H-11ZM-11 -6L0 2L11 -6',
  long: 'M-11 -7H11V7H-11ZM-11 0H11M-3 -7V0M4 0V7',
};
/** Lo que dice main al entrar a cada paso. */
const HELLO: Record<string, string> = {
  hello: '¡Hola! Soy main',
  code: 'Pasame el código',
  loop: 'De a una, por favor',
  paint: '¿Le cambio la caja?',
  input: 'Te escucho',
  freeze: 'Ojo con lo pesado',
  recap: '¡Vamos al prólogo!',
};
/** Lo que hace main, en el paso final: la hoja, la fila, el rodillo y el puntero. */
const JOBS = [
  { icon: 'M-9 -12H4L10 -6V12H-9ZM4 -12V-6H10M-5 -1H6M-5 3.5H6M-5 8H2', label: 'código' },
  { icon: 'M-13 -5H-6V5H-13ZM-3.5 -5H3.5V5H-3.5ZM6 -5H13V5H6Z', label: 'fila' },
  { icon: 'M-11 -11H7V-4H-11ZM7 -7.5H11V0H-1V4M-3 4H1V12H-3Z', label: 'pintar' },
  { icon: 'M-7 -12V9L-1.5 4L3 13L6.5 11.2L2.2 2.6H10Z', label: 'clics' },
] as const;

const NS = 'http://www.w3.org/2000/svg';

/** Lo que sube y se va después de un toque o de una tarea: una pieza chica con borde de tinta. */
type PuffKind = 'check' | 'heart' | 'wait' | 'ring' | 'dot';
const DISC = 'M-13 0a13 13 0 1 0 26 0a13 13 0 1 0 -26 0Z';
const PUFFS: Record<PuffKind, { d: string; fill: string }> = {
  check: { d: `${DISC}M-6 0L-2 4.5L6.5 -5`, fill: 'var(--pp-green-2)' },
  heart: {
    d: 'M0 9C-13 -1 -15 -8 -11 -13C-8 -17 -2 -16 0 -11C2 -16 8 -17 11 -13C15 -8 13 -1 0 9Z',
    fill: 'var(--in-heart)',
  },
  wait: { d: `${DISC}M-6 0h.01M0 0h.01M6 0h.01`, fill: 'var(--pp-well)' },
  ring: { d: DISC, fill: 'none' },
  dot: { d: 'M-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0Z', fill: 'var(--in-gold)' },
};
/** Los colores del papel picado del festejo. */
const CONFETTI = ['var(--in-gold)', 'var(--pp-green-2)', 'var(--in-heart)'];

/**
 * El nivel de entrada, "Conocé a main": qué es el hilo principal y de qué se
 * encarga, en siete pasos cortos (`INTRO_STEPS`). No hay nada que superar: se
 * mira, se toca y se sigue. Es una lección como la pantalla de nivel: a la
 * izquierda la hoja (encabezado, el escenario en su tarjeta, la línea de main y
 * los pasos como línea de tiempo, que es por donde se va de uno a otro) y a la
 * derecha la guía (el paso, qué hacer y sus botones; en el último, la salida).
 * Main es el mismo de siempre (`MAIN_BODY`, relleno plano y borde de tinta) y
 * reacciona a lo que pasa en la escena (ver la skill de animación vectorial):
 *  - vida: respira, parpadea y mira lo que pasa (GSAP);
 *  - toque: tocarlo suma velocidad a dos resortes (se aplasta y se tuerce);
 *  - reacción: asiente al terminar cada tarea; con una tarea larga le cae un
 *    bloque encima y queda congelado hasta terminarla.
 * La fila de tareas es la de `story.intro.logic` y avanza con un reloj por
 * cuadro. El texto de cada paso vive en HTML, en la guía; el dibujo es
 * decorado (`aria-hidden`) y todo lo que se hace en él tiene su botón.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-story-intro',
  imports: [RouterLink],
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <article
      class="in"
      [attr.data-step]="step().id"
      [attr.data-shape]="shape()"
      [class.is-frozen]="frozen()"
    >
      <div class="in-sheet">
        <header class="in-head">
          <p class="in-crumb">{{ where }}</p>
          <div class="in-title-row">
            <h1 class="in-title">{{ title }}</h1>
            <ul class="in-tags" aria-label="Sobre este nivel">
              <li class="pp-tag pp-tag--peach">{{ steps.length }} pasos</li>
              <li class="pp-tag pp-tag--mint">para mirar y tocar</li>
            </ul>
          </div>
          <p class="in-sub">Qué es el hilo principal y de qué se encarga.</p>
        </header>

        <section #stage class="pp-card in-stage" aria-label="El escenario">
          <svg
            #world
            class="in-world"
            [attr.viewBox]="'0 0 ' + L().view.w + ' ' + L().view.h"
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
            (pointerdown)="onWorldDown($event)"
          >
            <defs>
              <pattern id="in-p-grid" width="64" height="32" patternUnits="userSpaceOnUse">
                <path class="in-grid-wall" d="M0 16L32 0L64 16L32 32Z" />
              </pattern>
              <pattern
                id="in-p-tiles"
                width="128"
                height="64"
                patternUnits="userSpaceOnUse"
                [attr.patternTransform]="'translate(' + (L().main.x - 64) + ' ' + L().floor + ')'"
              >
                <path class="in-grid-floor" d="M0 32L64 0L128 32L64 64Z" />
              </pattern>
            </defs>

            <!-- La sala sigue más allá del dibujo: pared de papel con grilla y piso de baldosas. -->
            <rect
              class="in-wall"
              x="-3000"
              y="-3000"
              width="7000"
              [attr.height]="3000 + L().floor"
            />
            <rect
              x="-3000"
              y="-3000"
              width="7000"
              [attr.height]="3000 + L().floor"
              fill="url(#in-p-grid)"
            />
            <rect class="in-floor" x="-3000" [attr.y]="L().floor" width="7000" height="3000" />
            <rect
              x="-3000"
              [attr.y]="L().floor"
              width="7000"
              height="3000"
              fill="url(#in-p-tiles)"
            />
            <path class="in-horizon" [attr.d]="'M-3000 ' + L().floor + 'H4000'" />
            <!-- La baldosa de main. -->
            <g [attr.transform]="mainAt()">
              <path class="in-slab-side" d="M-160 2L0 48L160 2V16L0 62L-160 16Z" />
              <path class="in-slab-top" d="M-160 2L0 -44L160 2L0 48Z" />
            </g>

            <!-- Paso 1: el ovillo. Main es el hilo principal; el hilo sale de su mano. -->
            @if (step().id === 'hello') {
              <g class="in-prop">
                <path
                  class="in-leader"
                  [attr.d]="
                    'M' + L().yarn.x + ' ' + L().yarn.y + 'L' + L().plate.x + ' ' + L().plate.y
                  "
                />
                <path class="in-thread-ink" [attr.d]="threadPath()" />
                <path class="in-thread" [attr.d]="threadPath()" />
                <g [attr.transform]="'translate(' + L().yarn.x + ' ' + L().yarn.y + ')'">
                  <g #yarn class="in-yarn" (pointerdown)="poke($event)">
                    <circle class="in-yarn-ball" r="30" />
                    <path
                      class="in-yarn-line"
                      d="M-26 -10C-8 -22 14 -22 26 -8M-28 6C-6 -8 18 -6 28 8M-18 22C0 10 16 12 22 20"
                    />
                  </g>
                </g>
                <g [attr.transform]="'translate(' + L().plate.x + ' ' + L().plate.y + ')'">
                  <g class="in-pop">
                    <rect class="in-plate" x="-110" y="-22" width="220" height="44" rx="12" />
                    <text class="in-plate-text" y="6" text-anchor="middle">el hilo principal</text>
                  </g>
                </g>
              </g>
            }

            <!-- Paso 2: el código, en una hoja que se arrastra hasta main. -->
            @if (step().id === 'code') {
              <g
                #code
                class="in-code"
                [class.is-running]="codeLine() >= 0"
                [attr.transform]="'translate(' + L().code.home.x + ' ' + L().code.home.y + ')'"
                (pointerdown)="onCodeDown($event)"
              >
                <rect class="in-hard" x="-145" y="-85" width="300" height="184" rx="14" />
                <rect class="in-paper" x="-150" y="-92" width="300" height="184" rx="14" />
                <path
                  class="in-paper-tab"
                  d="M-150 -62V-78Q-150 -92 -136 -92H136Q150 -92 150 -78V-62Z"
                />
                <text class="in-paper-title" x="-130" y="-71">app.js</text>
                @if (codeLine() >= 0) {
                  <rect
                    class="in-code-mark"
                    x="-140"
                    [attr.y]="-46 + codeLine() * 32"
                    width="280"
                    height="30"
                    rx="8"
                  />
                }
                @for (l of codeLines; track $index) {
                  <text
                    class="in-code-line"
                    [class.is-read]="$index < codeLine() || codeDone()"
                    x="-128"
                    [attr.y]="-25 + $index * 32"
                  >
                    @for (tok of l; track $index) {
                      <tspan [attr.class]="'in-tok in-tok-' + tok[0]">{{ tok[1] }}</tspan>
                    }
                  </text>
                }
                @if (codeDone()) {
                  <g transform="translate(126 -77)">
                    <g class="in-pop">
                      <circle class="in-check" r="17" />
                      <path class="in-check-mark" d="M-8 0L-2 6L9 -6" />
                    </g>
                  </g>
                }
              </g>
            }

            <!-- Pintar, clics y congelarse: la ventanita del navegador. -->
            @if (hasWindow()) {
              <g
                class="in-prop"
                [attr.transform]="
                  'translate(' + L().win.x + ' ' + L().win.y + ') scale(' + L().props + ')'
                "
              >
                <rect class="in-hard" x="5" y="7" width="420" height="262" rx="16" />
                <rect class="in-win" x="0" y="0" width="420" height="262" rx="16" />
                <path class="in-win-bar" d="M0 34V16Q0 0 16 0H404Q420 0 420 16V34Z" />
                <circle class="in-win-dot" data-n="1" cx="22" cy="17" r="6" />
                <circle class="in-win-dot" data-n="2" cx="42" cy="17" r="6" />
                <circle class="in-win-dot" data-n="3" cx="62" cy="17" r="6" />
                <text class="in-win-title" x="210" y="22" text-anchor="middle">tu página</text>

                @if (step().id === 'paint') {
                  <rect
                    class="in-box"
                    [attr.x]="box().x"
                    [attr.y]="box().y"
                    [attr.width]="box().w"
                    [attr.height]="box().h"
                    [style.fill]="box().color"
                    rx="12"
                  />
                  @if (pending(); as p) {
                    @if (phase() === 'style') {
                      <g [attr.transform]="'translate(' + (p.x + p.w / 2) + ' ' + (p.y - 6) + ')'">
                        <g class="in-pop">
                          <rect class="in-tag" x="-86" y="-30" width="172" height="34" rx="11" />
                          <circle
                            class="in-tag-dot"
                            [style.fill]="p.color"
                            cx="-64"
                            cy="-13"
                            r="9"
                          />
                          <text class="in-tag-text" x="14" y="-7" text-anchor="middle">
                            color nuevo
                          </text>
                        </g>
                      </g>
                    }
                    @if (phase() === 'layout' || phase() === 'paint') {
                      <rect
                        class="in-outline"
                        [attr.x]="p.x"
                        [attr.y]="p.y"
                        [attr.width]="p.w"
                        [attr.height]="p.h"
                        rx="12"
                      />
                    }
                    @if (phase() === 'paint') {
                      <rect
                        class="in-fill"
                        [attr.x]="p.x"
                        [attr.y]="p.y"
                        [attr.width]="p.w"
                        [attr.height]="p.h"
                        [style.fill]="p.color"
                        [style.transform-origin]="p.x + 'px ' + p.y + 'px'"
                        rx="12"
                      />
                    }
                  }
                  <g class="in-phases" transform="translate(0 318)">
                    @for (ph of phases; track ph; let i = $index) {
                      <g
                        class="in-phase"
                        [attr.transform]="'translate(' + (80 + i * 130) + ' 0)'"
                        [class.is-on]="phase() === ph"
                        [class.is-past]="phaseIndex() > i"
                      >
                        <rect x="-60" y="-22" width="120" height="44" rx="12" />
                        <text y="6" text-anchor="middle">{{ phaseName[ph] }}</text>
                      </g>
                    }
                  </g>
                } @else {
                  <!-- El corazón y lo escrito cambian recién cuando main los atiende. -->
                  <g class="in-heart-btn" (pointerdown)="onHeart($event)">
                    <rect class="in-flat" x="30" y="62" width="180" height="84" rx="18" />
                    <rect class="in-btn" x="30" y="58" width="180" height="84" rx="18" />
                    <g transform="translate(82 104)">
                      <g #heart>
                        <path
                          class="in-heart"
                          d="M0 16C-24 -2 -28 -15 -21 -24C-15 -32 -4 -30 0 -21C4 -30 15 -32 21 -24C28 -15 24 -2 0 16Z"
                        />
                      </g>
                    </g>
                    <text class="in-count" x="160" y="111" text-anchor="middle">{{ likes() }}</text>
                  </g>
                  <rect class="in-field" x="30" y="166" width="360" height="66" rx="12" />
                  <text class="in-typed" [class.is-empty]="!typed()" x="50" y="206">
                    {{ typed() || 'escribí algo…' }}
                  </text>
                  @if (step().id === 'freeze') {
                    <!-- Una animación de la página: gira solo si main puede pintar. -->
                    <g transform="translate(318 92)">
                      <g #spinner>
                        @for (a of spinnerDots; track a) {
                          <circle
                            class="in-spin-dot"
                            [attr.cx]="dotAt(a).x"
                            [attr.cy]="dotAt(a).y"
                            [attr.r]="3 + a * 0.8"
                          />
                        }
                      </g>
                    </g>
                    <text class="in-win-note" x="318" y="146" text-anchor="middle">animación</text>
                  }
                }
              </g>
            }

            <!-- La fila de tareas, en el piso, a la derecha de main. -->
            @if (hasQueue()) {
              <g class="in-queue">
                <path
                  class="in-queue-floor"
                  [attr.d]="
                    'M' +
                    (L().queue.x - 46) +
                    ' ' +
                    (L().queue.y + 40) +
                    'H' +
                    (L().queue.x + L().queue.slots * L().queue.step)
                  "
                />
                <text
                  class="in-queue-label"
                  [attr.x]="L().queue.x - 40"
                  [attr.y]="L().queue.y + 62"
                >
                  fila de tareas
                </text>
                @for (t of shownQueue(); track t.id; let i = $index) {
                  <g
                    class="in-slot"
                    [style.transform]="
                      'translate(' +
                      (L().queue.x + i * L().queue.step) +
                      'px,' +
                      L().queue.y +
                      'px)'
                    "
                  >
                    <g class="in-arrive">
                      <g class="in-task" [attr.data-kind]="t.kind">
                        <rect x="-38" y="-32" width="76" height="64" rx="12" />
                        <path
                          class="in-task-icon"
                          transform="translate(0 -9)"
                          [attr.d]="icon(t.kind)"
                        />
                        <text class="in-task-label" y="23" text-anchor="middle">{{ t.label }}</text>
                      </g>
                    </g>
                  </g>
                }
                @if (hidden()) {
                  <text
                    class="in-more"
                    [attr.x]="L().queue.x + (L().queue.slots - 1) * L().queue.step + 50"
                    [attr.y]="L().queue.y + 8"
                  >
                    +{{ hidden() }}
                  </text>
                }
              </g>
            }

            <!-- Main: relleno plano y borde de tinta, como en los demás niveles. -->
            <g [attr.transform]="mainAt()">
              <ellipse class="in-contact" rx="94" ry="13" />
              <g #hop>
                <g #spring class="in-hero" (pointerdown)="poke($event)">
                  <g #body>
                    <ellipse class="in-h-dark" cx="-38" cy="-2" rx="28" ry="12" />
                    <ellipse class="in-h-dark" cx="44" cy="-2" rx="28" ry="12" />
                    <path class="in-h-skin" [attr.d]="mainBody" />
                    <ellipse class="in-h-belly" cx="10" cy="-58" rx="50" ry="40" />
                    <rect class="in-h-badge" x="-22" y="-72" width="64" height="24" rx="12" />
                    <text class="in-h-badge-text" x="10" y="-55" text-anchor="middle">main</text>
                    <g transform="translate(-80 -96)">
                      <path class="in-h-arm-ink" d="M0 0C-16 10 -22 22 -14 34" />
                      <path class="in-h-arm" d="M0 0C-16 10 -22 22 -14 34" />
                      <circle class="in-h-dark" cx="-13" cy="36" r="13" />
                    </g>
                    <g transform="translate(84 -96)">
                      <path class="in-h-arm-ink" d="M0 0C16 10 22 22 14 34" />
                      <path class="in-h-arm" d="M0 0C16 10 22 22 14 34" />
                      <circle class="in-h-dark" cx="13" cy="36" r="13" />
                    </g>
                    <g transform="translate(14 -140)">
                      @for (e of eyes; track e.x) {
                        <g [attr.transform]="'translate(' + e.x + ' ' + e.y + ')'">
                          <g class="in-h-lid">
                            <ellipse class="in-h-eye" [attr.rx]="e.r" [attr.ry]="e.r * 1.12" />
                            <g class="in-h-pupil">
                              <circle class="in-h-ink" [attr.r]="e.r * 0.52" />
                              <circle
                                class="in-h-white"
                                [attr.cx]="e.r * 0.2"
                                [attr.cy]="-e.r * 0.24"
                                [attr.r]="e.r * 0.18"
                              />
                            </g>
                          </g>
                        </g>
                      }
                      <path class="in-h-brow" d="M-42 -24Q-30 -32 -16 -26" />
                      <path class="in-h-brow" d="M12 -30Q28 -38 44 -30" />
                      <ellipse class="in-h-cheek" cx="-40" cy="26" rx="12" ry="6" />
                      <ellipse class="in-h-cheek" cx="50" cy="24" rx="13" ry="6" />
                      @if (frozen()) {
                        <path class="in-h-mouth" d="M-6 34Q6 28 18 34" />
                      } @else {
                        <path class="in-h-mouth" d="M-8 28Q6 42 20 28" />
                      }
                    </g>
                    <g transform="translate(10 -204)">
                      <path
                        class="in-h-gold"
                        d="M-38 4L-44 -34L-20 -14L0 -44L20 -14L44 -34L38 4Z"
                      />
                      <path class="in-h-gold-dark" d="M-38 4L38 4L37 -4L-37 -4Z" />
                      <circle class="in-h-gem" cy="-8" r="5" />
                    </g>
                    <path class="in-h-frost" [attr.d]="mainBody" />
                  </g>
                </g>
              </g>
            </g>

            <!-- Lo que main tiene entre manos, sobre su corona, con lo que le falta. -->
            @if (hasQueue()) {
              <g
                class="in-held"
                [attr.transform]="'translate(' + L().held.x + ' ' + L().held.y + ')'"
              >
                <circle class="in-ring-back" r="61" />
                <circle class="in-ring-track" r="53" />
                @for (t of heldList(); track t.id) {
                  <g
                    class="in-take"
                    [style.--in-from-x]="takeFrom().x + 'px'"
                    [style.--in-from-y]="takeFrom().y + 'px'"
                  >
                    <circle
                      class="in-ring"
                      r="53"
                      pathLength="100"
                      [style.stroke-dashoffset]="100 - progress() * 100"
                    />
                    <g class="in-task" [attr.data-kind]="t.kind">
                      <rect x="-38" y="-32" width="76" height="64" rx="12" />
                      <path
                        class="in-task-icon"
                        transform="translate(0 -9)"
                        [attr.d]="icon(t.kind)"
                      />
                      <text class="in-task-label" y="23" text-anchor="middle">{{ t.label }}</text>
                    </g>
                  </g>
                }
                <g #loopArrow class="in-loop-arrow">
                  <path d="M-72 -18A74 74 0 0 1 58 -46" />
                  <path class="in-loop-head" d="M49 -60L67 -42L45 -34Z" />
                </g>
              </g>
              <g
                class="in-done"
                [attr.transform]="'translate(' + L().done.x + ' ' + L().done.y + ')'"
              >
                <rect x="-54" y="-15" width="108" height="30" rx="15" />
                <text y="5" text-anchor="middle">
                  hechas
                  <tspan class="in-done-n">{{ loop().done }}</tspan>
                </text>
              </g>
            }

            <!-- La tarea larga: un bloque que le cae encima a main. -->
            @if (step().id === 'freeze') {
              <g [attr.transform]="'translate(' + L().held.x + ' 0)'">
                <g #block class="in-block" transform="translate(0 -300)">
                  <g [attr.transform]="'scale(' + L().props + ')'">
                    <rect class="in-block-side" x="-92" y="-124" width="184" height="124" rx="12" />
                    <rect class="in-block-face" x="-92" y="-124" width="184" height="114" rx="12" />
                    <rect class="in-block-strap" x="-92" y="-100" width="184" height="9" />
                    <text class="in-block-small" y="-70" text-anchor="middle">tarea larga</text>
                    <rect class="in-block-track" x="-66" y="-60" width="132" height="14" rx="7" />
                    <rect
                      class="in-block-fill"
                      x="-66"
                      y="-60"
                      [attr.width]="132 * longProgress()"
                      height="14"
                      rx="7"
                    />
                    <text class="in-block-big" y="-21" text-anchor="middle">{{ longLabel }}</text>
                  </g>
                </g>
              </g>
            }

            <!-- Paso final: lo que hace main, alrededor de main. -->
            @if (step().id === 'recap') {
              @for (j of jobs; track j.label; let i = $index) {
                <g [attr.transform]="'translate(' + L().jobs[i].x + ' ' + L().jobs[i].y + ')'">
                  <g class="in-job" [style.animation-delay]="0.2 + i * 0.15 + 's'">
                    <circle class="in-job-disc" [attr.data-n]="i" r="56" />
                    <path
                      class="in-job-icon"
                      transform="translate(0 -12) scale(1.5)"
                      [attr.d]="j.icon"
                    />
                    <text class="in-job-label" y="34" text-anchor="middle">{{ j.label }}</text>
                  </g>
                </g>
              }
            }

            <!-- Lo que dice main (decorado: el texto de verdad está en la guía). -->
            @for (line of saying(); track line.text) {
              <g [attr.transform]="'translate(' + sayAt().x + ' ' + sayAt().y + ')'">
                <g class="in-say">
                  <path class="in-say-bubble" [attr.d]="sayPath(line.text)" />
                  <text class="in-say-text" y="2" text-anchor="middle">{{ line.text }}</text>
                </g>
              </g>
            }

            <g #fx class="in-fx"></g>
          </svg>
        </section>

        <!-- La línea de main: qué hace y cuánto tarda cada cosa, como en las DevTools. -->
        <section class="pp-card in-tape" aria-labelledby="in-tape-title">
          <div class="in-tape-head">
            <h2 id="in-tape-title" class="pp-kicker">La línea de main</h2>
            <span class="in-tape-scale">cada raya, 1 s</span>
          </div>
          <div #lane class="in-lane" role="img" [attr.aria-label]="laneSummary()">
            <span class="in-lane-name" aria-hidden="true">main</span>
            <div class="in-lane-track" aria-hidden="true">
              <div class="in-lane-grid"></div>
              <div class="in-lane-tape">
                @for (s of trace().spans; track s.id) {
                  <span
                    class="in-span"
                    [attr.data-kind]="s.kind"
                    [class.is-running]="s.end === null"
                    [style.--s]="s.start - laneOrigin"
                    [style.--e]="s.end === null ? null : s.end - laneOrigin"
                  >
                    <b>{{ s.label }}</b>
                    @if (s.end !== null) {
                      <i>{{ fmtMs(s.end - s.start) }}</i>
                    }
                  </span>
                }
              </div>
              <span class="in-lane-now"><b>ahora</b></span>
              @if (!trace().spans.length) {
                <span class="in-lane-idle">libre: esperando algo que hacer</span>
              }
            </div>
          </div>
        </section>

        <!-- Los pasos del nivel, como una línea de tiempo: entre pasos se va solo por acá. -->
        <nav class="pp-card in-path" aria-labelledby="in-path-title">
          <h2 id="in-path-title" class="pp-kicker">Pasos: tocá un número</h2>
          <ol class="in-steps">
            @for (s of steps; track s.id; let i = $index) {
              <li [class.is-seen]="i < stepIndex()" [class.is-here]="i === stepIndex()">
                <button
                  type="button"
                  class="in-step"
                  [attr.aria-current]="i === stepIndex() ? 'step' : null"
                  [attr.aria-label]="'Paso ' + (i + 1) + ': ' + s.title"
                  [title]="s.title"
                  (click)="go(i)"
                >
                  <span class="in-step-n">{{ i + 1 }}</span>
                  <span class="in-step-name">{{ s.title }}</span>
                </button>
              </li>
            }
          </ol>
        </nav>
      </div>

      <div class="in-side">
        <section class="pp-card in-guide" aria-labelledby="in-step-title">
          <div class="in-guide-top">
            <span class="pp-kicker">Paso {{ stepIndex() + 1 }} / {{ steps.length }}</span>
            <span class="pp-tag" [class]="mainState().tag" aria-hidden="true">
              main: {{ mainState().label }}
            </span>
          </div>
          <!-- La región que anuncia el paso no se recrea: lo que cambia es lo de adentro. -->
          <div aria-live="polite">
            @for (s of [step()]; track s.id) {
              <div class="in-text">
                <h2 id="in-step-title" class="in-ask">{{ s.title }}</h2>
                @for (l of s.lines; track $index) {
                  <p class="in-line">{{ l }}</p>
                }
              </div>
            }
          </div>

          <!-- Qué hacer en la escena; todo lo que se hace en el dibujo tiene su botón acá. -->
          <div class="pp-callout in-now">
            <span class="pp-callout-icon" aria-hidden="true">
              <svg class="in-now-icon" viewBox="-12 -12 24 24">
                <path [attr.d]="icon('click')" />
              </svg>
            </span>
            <p>{{ step().hint }}</p>
          </div>

          @if (step().id !== 'recap') {
            <div class="in-actions">
              @switch (step().id) {
                @case ('hello') {
                  <button type="button" class="pp-btn" (click)="poke(null)">Saludar a main</button>
                }
                @case ('code') {
                  <button
                    type="button"
                    class="pp-btn"
                    [disabled]="codeLine() >= 0"
                    (click)="runCode()"
                  >
                    Pasarle el código
                  </button>
                }
                @case ('loop') {
                  <button type="button" class="pp-btn" (click)="send('click')">+ Clic</button>
                  <button type="button" class="pp-btn" (click)="send('timer')">+ Timer</button>
                  <button type="button" class="pp-btn" (click)="send('message')">+ Mensaje</button>
                }
                @case ('paint') {
                  <button type="button" class="pp-btn" [disabled]="!!pending()" (click)="repaint()">
                    Cambiar la caja
                  </button>
                }
                @case ('input') {
                  <button type="button" class="pp-btn" (click)="send('click')">
                    Tocar el corazón
                  </button>
                  <button type="button" class="pp-btn" (click)="typeKey()">Una tecla</button>
                }
                @case ('freeze') {
                  <button
                    type="button"
                    class="pp-btn in-act--heavy"
                    [disabled]="hasLong()"
                    (click)="send('long')"
                  >
                    Darle una tarea larga
                  </button>
                  <button type="button" class="pp-btn" (click)="send('click')">
                    Tocar el corazón
                  </button>
                  <button type="button" class="pp-btn" (click)="typeKey()">Una tecla</button>
                }
              }
            </div>
          }
          <p class="in-note" aria-live="polite">{{ note() }}</p>

          <!-- Entre pasos se va con los números de la línea de tiempo; acá solo la salida del nivel. -->
          @if (isLast()) {
            <a class="pp-btn pp-btn--pop pp-btn--block in-next" [routerLink]="nextLink()">
              <span>
                <b>Seguir:</b>
                {{ nextTitle }}
              </span>
              <span aria-hidden="true">→</span>
            </a>
          }
        </section>
      </div>
    </article>
  `,
  styleUrls: ['./story-intro.component.scss', './story-intro.scene.scss'],
})
export class StoryIntroComponent {
  private readonly progressSvc = inject(StoryProgress);
  protected readonly themeId = inject(ThemeService).activeId;
  private readonly stageEl = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly world = viewChild.required<ElementRef<SVGSVGElement>>('world');
  private readonly springEl = viewChild.required<ElementRef<SVGGElement>>('spring');
  private readonly hopEl = viewChild.required<ElementRef<SVGGElement>>('hop');
  private readonly bodyEl = viewChild.required<ElementRef<SVGGElement>>('body');
  private readonly fxEl = viewChild.required<ElementRef<SVGGElement>>('fx');
  private readonly codeEl = viewChild<ElementRef<SVGGElement>>('code');
  private readonly yarnEl = viewChild<ElementRef<SVGGElement>>('yarn');
  private readonly heartEl = viewChild<ElementRef<SVGGElement>>('heart');
  private readonly spinnerEl = viewChild<ElementRef<SVGGElement>>('spinner');
  private readonly blockEl = viewChild<ElementRef<SVGGElement>>('block');
  private readonly loopArrowEl = viewChild<ElementRef<SVGGElement>>('loopArrow');

  protected readonly mainBody = MAIN_BODY;
  protected readonly title = INTRO.title;
  /** Dónde está el nivel: "00. Prólogo / Nivel 1 / 2", como en la pantalla de nivel. */
  protected readonly where = levelCrumb(INTRO);
  protected readonly steps = INTRO_STEPS;
  protected readonly codeLines = CODE_LINES;
  protected readonly phases = PAINT_PHASES;
  protected readonly jobs = JOBS;
  protected readonly phaseName: Record<PaintPhase, string> = {
    style: '1 Estilo',
    layout: '2 Layout',
    paint: '3 Paint',
  };
  protected readonly spinnerDots = [0, 1, 2, 3, 4, 5, 6, 7];
  protected readonly eyes = [
    { x: -28, y: 2, r: 15 },
    { x: 28, y: 0, r: 19 },
  ];

  /** Apaisado o casi cuadrado: lo decide la forma de la tarjeta del escenario. */
  protected readonly shape = signal<'wide' | 'tall'>('wide');
  protected readonly L = computed(() => LAYOUTS[this.shape()]);
  /** Los pies de main: ahí se paran él y su baldosa. */
  protected readonly mainAt = computed(() => {
    const { x, y, s } = this.L().main;
    return `translate(${x} ${y}) scale(${s})`;
  });
  /** El hilo, de la mano de main al ovillo. */
  protected readonly threadPath = computed(() => {
    const { main, yarn } = this.L();
    const hx = main.x + 98 * main.s;
    const hy = main.y - 60 * main.s;
    return `M${hx} ${hy}C${hx + 50} ${hy + 20} ${yarn.x - 70} ${yarn.y + 14} ${yarn.x - 26} ${yarn.y + 8}`;
  });
  protected readonly sayAt = computed(() => (this.hasQueue() ? this.L().sayBusy : this.L().say));
  /** Desde dónde vuela la tarjeta que main toma: la primera de la fila. */
  protected readonly takeFrom = computed(() => {
    const { queue, held } = this.L();
    return { x: queue.x - held.x, y: queue.y - held.y };
  });

  protected readonly stepIndex = signal(0);
  protected readonly step = computed(() => INTRO_STEPS[this.stepIndex()]);
  protected readonly isLast = computed(() => nextStep(this.stepIndex()) === null);
  /** Lo que dice el bloque de la tarea larga: lo que dura de verdad. */
  protected readonly longLabel = `${(TASK_MS.long / 1000).toLocaleString('es', {
    maximumFractionDigits: 1,
  })} segundos`;
  /** Las letras que escribe la tecla de la tarjeta (para quien no tiene teclado). */
  private typedKeys = 0;
  private readonly after = nextLevel(INTRO_ID);
  protected readonly nextTitle = this.after?.title ?? 'el inicio';
  protected readonly nextLink = computed(() =>
    this.after ? ['/t', this.themeId(), 'example', this.after.id] : ['/t', this.themeId()],
  );

  /** Lo que dice main en el globo, en un arreglo para rearmarlo (y su entrada) en cada cambio. */
  private readonly says = signal('');
  protected readonly saying = computed(() => (this.says() ? [{ text: this.says() }] : []));
  /** Lo que acaba de pasar, en una línea (por ejemplo, que un clic quedó esperando). */
  protected readonly note = signal('');

  // ── La fila de main ──
  protected readonly loop = signal<MainLoop>(emptyLoop());
  protected readonly frozen = computed(() => isFrozen(this.loop()));
  protected readonly progress = computed(() => progressOf(this.loop()));
  protected readonly hidden = computed(() => hiddenInQueue(this.loop(), this.L().queue.slots));
  protected readonly shownQueue = computed(() => this.loop().queue.slice(0, this.L().queue.slots));
  /** Lo que main tiene entre manos (la tarea larga se dibuja aparte, como bloque). */
  protected readonly heldList = computed<IntroTask[]>(() => {
    const c = this.loop().current;
    return c && c.task.kind !== 'long' ? [c.task] : [];
  });
  protected readonly hasLong = computed(() => {
    const l = this.loop();
    return l.current?.task.kind === 'long' || l.queue.some((t) => t.kind === 'long');
  });
  protected readonly longProgress = computed(() => (this.frozen() ? this.progress() : 0));
  protected readonly hasQueue = computed(() =>
    ['loop', 'input', 'freeze'].includes(this.step().id),
  );
  protected readonly hasWindow = computed(() =>
    ['paint', 'input', 'freeze'].includes(this.step().id),
  );
  protected readonly likes = signal(0);
  protected readonly typed = signal('');

  // ── La línea de main: qué hace y cuánto tarda ──
  protected readonly trace = signal<MainTrace>(emptyTrace());
  /** La hora en que se armó la línea: cada tramo se ubica respecto de ella. */
  protected readonly laneOrigin = performance.now();
  protected readonly fmtMs = formatMs;
  protected readonly laneSummary = computed(() => {
    const s = this.trace().spans;
    const last = s[s.length - 1];
    if (!last) return 'Línea de main: libre, esperando algo que hacer.';
    return last.end === null
      ? `Línea de main: ahora está haciendo ${last.label}.`
      : `Línea de main: lo último fue ${last.label}, tardó ${formatMs(last.end - last.start)}.`;
  });
  private readonly laneEl = viewChild.required<ElementRef<HTMLElement>>('lane');
  /** Qué tramo de la línea es cada tarea de la fila. */
  private readonly spanOfTask = new Map<number, number>();

  // ── El código ──
  /** La línea que main está leyendo (-1: no está leyendo). */
  protected readonly codeLine = signal(-1);
  protected readonly codeDone = signal(false);

  // ── Pintar ──
  protected readonly box = signal<Box>(BOXES[0]);
  protected readonly pending = signal<Box | null>(null);
  protected readonly phase = signal<PaintPhase | null>(null);
  protected readonly phaseIndex = computed(() => {
    const p = this.phase();
    return p ? PAINT_PHASES.indexOf(p) : -1;
  });
  private paintFrom = 0;
  private boxN = 0;

  /** Main está en medio de algo: una tarea de la fila, pintar o leer el código. */
  private readonly busy = computed(
    () => !!this.loop().current || !!this.pending() || this.codeLine() >= 0,
  );
  /** Cómo está main ahora, para la etiqueta de la guía. */
  protected readonly mainState = computed(() => {
    if (this.frozen()) return { label: 'congelado', tag: 'pp-tag--red' };
    return this.busy()
      ? { label: 'ocupado', tag: 'pp-tag--peach' }
      : { label: 'libre', tag: 'pp-tag--green' };
  });

  /** Calma: sin viajes ni bucles; la información queda igual. */
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private ready = false;
  private raf = 0;
  private dead = false;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  /** La vuelta de la hoja del código a su lugar, agendada al terminar de leerla. */
  private codeHome?: ReturnType<typeof setTimeout>;
  private gctx?: gsap.Context;
  private sayCall?: gsap.core.Tween;
  private blinkCall?: gsap.core.Tween;
  /** Resortes del toque: aplastar y torcer. Un toque suma velocidad, no fija una pose. */
  private readonly squash = spring(0, 260, 7);
  private readonly tilt = spring(0, 180, 6);
  private pokes = 0;
  private spin = 0;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      // El dibujo llena la tarjeta del escenario y nada lo tapa: alcanza con
      // su forma para elegir el trazado que se ve más grande.
      const resize = new ResizeObserver(([e]) => {
        const { width, height } = e.contentRect;
        this.shape.set(width < height * 1.25 ? 'tall' : 'wide');
      });
      resize.observe(this.stageEl().nativeElement);
      destroyRef.onDestroy(() => resize.disconnect());
      this.gctx = gsap.context(() => undefined, this.world().nativeElement);
      this.ready = true;
      this.life();
      this.enterStep();
      let last = performance.now();
      const tick = (now: number) => {
        if (this.dead) return;
        this.frame(now, now - last);
        last = now;
        this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    });
    // Cada paso arranca de cero: la fila vacía, las cosas en su lugar.
    effect(() => {
      this.stepIndex();
      untracked(() => {
        if (this.ready) this.enterStep();
      });
    });
    // Al cambiar de trazado, la hoja del código vuelve a su lugar del trazado nuevo.
    effect(() => {
      const home = this.L().code.home;
      untracked(() => {
        const code = this.codeEl()?.nativeElement;
        if (code && this.codeLine() < 0) gsap.set(code, { x: home.x, y: home.y });
      });
    });
    destroyRef.onDestroy(() => {
      this.dead = true;
      cancelAnimationFrame(this.raf);
      for (const t of this.timers) clearTimeout(t);
      this.gctx?.revert();
      this.sayCall?.kill();
      this.blinkCall?.kill();
    });
  }

  protected icon(kind: IntroTaskKind): string {
    return KIND_ICON[kind];
  }
  protected dotAt(i: number): Pt {
    const a = (i / 8) * Math.PI * 2;
    return { x: 22 * Math.cos(a), y: 22 * Math.sin(a) };
  }
  /** El globo de main, de una pieza: una caja redondeada con el pico abajo a la izquierda. */
  protected sayPath(text: string): string {
    // La letra es monoespaciada: cada una ocupa 0,6 de su tamaño (19).
    const w = Math.max(120, text.length * 11.4 + 36) / 2;
    return (
      `M${-w + 14} -28H${w - 14}Q${w} -28 ${w} -14V4Q${w} 18 ${w - 14} 18H-22L-64 44L-46 18` +
      `H${-w + 14}Q${-w} 18 ${-w} 4V-14Q${-w} -28 ${-w + 14} -28Z`
    );
  }

  // ── Navegación entre pasos ──
  protected go(i: number): void {
    this.stepIndex.set(clampStep(i));
  }

  /** Pone el paso en su estado inicial y main dice algo. */
  private enterStep(): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.loop.set(emptyLoop());
    // La línea sigue (el tiempo no vuelve atrás); lo que corría se corta acá.
    this.trace.update((t) => traceStop(t, performance.now()));
    this.spanOfTask.clear();
    this.likes.set(0);
    this.typed.set('');
    this.codeLine.set(-1);
    this.codeDone.set(false);
    this.pending.set(null);
    this.phase.set(null);
    this.note.set('');
    this.toRest();
    const id = this.step().id;
    this.say(HELLO[id]);
    this.look(id === 'recap' ? { x: 0, y: -0.6 } : { x: 1, y: id === 'hello' ? 0.3 : -0.4 });
    if (id === 'recap') {
      // Verlo entero cuenta como recorrido: la barra de niveles lo marca y main festeja.
      this.progressSvc.completePath(INTRO_ID, 'seen');
      this.cheer();
    }
  }

  // ── Cada cuadro: la fila avanza, pintar avanza, los resortes se mueven ──
  private frame(now: number, dt: number): void {
    if (this.hasQueue()) {
      const was = this.loop();
      if (was.current || was.queue.length) {
        const step = advance(was, dt);
        this.loop.set(step.loop);
        // En orden: lo que venía de antes termina; después, cada una que tomó
        // empieza (y, si un cuadro largo alcanzó para todo, también termina).
        const startedIds = new Set(step.started.map((t) => t.id));
        for (const t of step.finished) if (!startedIds.has(t.id)) this.onFinished(t);
        for (const t of step.started) {
          this.onStarted(t);
          const done = step.finished.find((f) => f.id === t.id);
          if (done) this.onFinished(done);
        }
      }
    }
    const pending = this.pending();
    if (pending) {
      const ph = paintPhaseAt(now - this.paintFrom);
      // `ph === null` es "ya pasaron las tres": se cierra aunque un cuadro
      // tardío se las haya salteado (si no, el botón quedaba apagado).
      if (ph !== this.phase() || ph === null) {
        this.phase.set(ph);
        if (ph) {
          this.mark(ph, PHASE_LABEL[ph]);
          this.nod();
        } else {
          this.trace.update((t) => traceStop(t, now));
          this.box.set(pending);
          this.pending.set(null);
          this.say('¡Listo, pintado!');
        }
      }
    }
    // La línea de main corre: un custom property por cuadro, sin re-renderizar los tramos.
    this.laneEl().nativeElement.style.setProperty('--lane-now', (now - this.laneOrigin).toFixed(1));
    this.trace.update((t) => tracePrune(t, now));
    // La animación de la página gira solo mientras main puede pintar.
    const spinner = this.spinnerEl()?.nativeElement;
    if (spinner && !this.frozen()) {
      this.spin = (this.spin + (this.calm ? 0 : dt * 0.25)) % 360;
      spinner.setAttribute('transform', `rotate(${this.spin.toFixed(1)})`);
    }
    stepSprings([this.squash, this.tilt], dt / 1000);
    const sq = this.squash.x;
    this.springEl().nativeElement.setAttribute(
      'transform',
      `rotate(${this.tilt.x.toFixed(2)}) scale(${(1 + sq * 0.6).toFixed(3)} ${(1 - sq).toFixed(3)})`,
    );
  }

  /** Main empieza algo: un tramo nuevo en su línea. Devuelve el tramo. */
  private mark(kind: TraceKind, label: string): number {
    let id = 0;
    this.trace.update((t) => {
      const next = traceStart(t, kind, label, performance.now());
      id = next.id;
      return next.trace;
    });
    return id;
  }
  private unmark(id: number): void {
    this.trace.update((t) => traceEnd(t, id, performance.now()));
  }

  private onStarted(t: IntroTask): void {
    this.spanOfTask.set(t.id, this.mark(t.kind, t.kind === 'key' ? `tecla ${t.label}` : t.label));
    if (t.kind === 'long') {
      this.dropBlock();
      return;
    }
    const arrow = this.loopArrowEl()?.nativeElement;
    if (arrow && !this.calm) {
      this.anim(() =>
        gsap.fromTo(
          arrow,
          { rotation: 0, svgOrigin: '0 0' },
          { rotation: 360, duration: 0.5, ease: 'power2.inOut', overwrite: true },
        ),
      );
    }
    this.look({ x: 0.2, y: -1 });
  }

  private onFinished(t: IntroTask): void {
    const span = this.spanOfTask.get(t.id);
    if (span !== undefined) {
      this.unmark(span);
      this.spanOfTask.delete(t.id);
    }
    if (t.kind === 'long') {
      this.liftBlock();
      this.note.set('Terminé la tarea larga. Ahora atiendo la fila.');
      return;
    }
    if (t.kind === 'click' && this.step().id !== 'loop') {
      this.likes.update((n) => n + 1);
      const heart = this.heartEl()?.nativeElement;
      if (heart && !this.calm) {
        this.anim(() =>
          gsap.fromTo(
            heart,
            { scale: 1.5, transformOrigin: '50% 50%' },
            { scale: 1, duration: 0.35, ease: 'back.out(3)', overwrite: true },
          ),
        );
      }
    }
    if (t.kind === 'key') this.typed.update((s) => (s + t.label).slice(-18));
    this.nod();
    const { held } = this.L();
    this.puff(held.x + 70, held.y - 40, 'check');
  }

  // ── Lo que dispara el alumno ──
  protected send(kind: IntroTaskKind): void {
    if (kind === 'long' && this.hasLong()) return;
    this.loop.update((l) => arrive(l, kind));
    if (kind === 'long') this.note.set('');
    else if (this.hasLong()) this.note.set('Main está ocupado: tu clic espera en la fila.');
  }

  protected onKey(event: KeyboardEvent): void {
    const id = this.step().id;
    if (id !== 'input' && id !== 'freeze') return;
    // Una tecla mantenida se repite decenas de veces por segundo: llenaba la
    // fila y dejaba a main ocupado medio minuto.
    if (event.repeat) return;
    if (event.ctrlKey || event.metaKey || event.altKey || !/^[\p{L}\p{N}]$/u.test(event.key)) {
      return;
    }
    this.key(event.key);
  }

  /** La tecla de la tarjeta: escribe "hola" de a una letra (en el celular no hay teclado). */
  protected typeKey(): void {
    this.key('hola'[this.typedKeys++ % 4]);
  }

  private key(letter: string): void {
    this.loop.update((l) => arrive(l, 'key', letter));
    if (this.hasLong()) this.note.set('Main está ocupado: tu tecla espera en la fila.');
  }

  protected onHeart(event: PointerEvent): void {
    event.stopPropagation();
    this.send('click');
    this.spark(event, 'heart');
  }

  protected onWorldDown(event: PointerEvent): void {
    // Tocar alrededor también cuenta: main mira hacia ahí.
    const p = this.toWorld(event);
    const { main } = this.L();
    this.look({ x: (p.x - main.x) / 260, y: (p.y - (main.y - 150 * main.s)) / 260 });
  }

  /** Tocar a main (o saludarlo con el botón): los resortes suman velocidad según dónde. */
  protected poke(event: PointerEvent | null): void {
    event?.stopPropagation();
    const { main } = this.L();
    if (this.frozen()) {
      // Congelado no reacciona: ni se mueve. Lo que se toca espera en la fila.
      this.send('click');
      if (event) this.spark(event, 'wait');
      return;
    }
    const p = event ? this.toWorld(event) : { x: main.x + 40, y: main.y - 200 * main.s };
    const side = Math.sign(p.x - main.x) || 1;
    const high = Math.min(1, Math.max(0, (main.y - p.y) / (240 * main.s)));
    if (!this.calm) {
      this.squash.v += 2.4 + high * 2.2;
      this.tilt.v -= side * (40 + high * 80);
    }
    // Atender el toque también es una tarea de main (estirada para que se vea).
    // Si está en medio de otra, no se anota: abrir un tramo cierra el que
    // corría, y la línea mostraría a main haciendo dos cosas a la vez.
    if (!this.busy()) {
      const hello = this.mark('hello', 'saludo');
      this.later(() => this.unmark(hello), HELLO_MS);
    }
    this.say(POKES[this.pokes++ % POKES.length]);
    if (event) this.spark(event, 'ring');
    const yarn = this.yarnEl()?.nativeElement;
    if (yarn && !this.calm) {
      // El ovillo también se sacude: está atado a main.
      this.anim(() =>
        gsap.fromTo(
          yarn,
          { rotation: 0, y: 0, transformOrigin: '50% 50%' },
          {
            keyframes: { y: [0, -30, 0, -9, 0], rotation: [0, 140, 220, 250, 260] },
            duration: 0.9,
            ease: 'power1.out',
            overwrite: true,
          },
        ),
      );
    }
  }

  // ── El código: se arrastra hasta main (o se toca) ──
  protected onCodeDown(event: PointerEvent): void {
    event.stopPropagation();
    event.preventDefault();
    if (this.codeLine() >= 0) return;
    const code = this.codeEl()?.nativeElement;
    if (!code) return;
    this.holdCode(code);
    const start = this.toWorld(event);
    const from = { x: Number(gsap.getProperty(code, 'x')), y: Number(gsap.getProperty(code, 'y')) };
    let far = 0;
    const target = event.currentTarget as Element;
    target.setPointerCapture?.(event.pointerId);
    const move = (e: Event) => {
      const p = this.toWorld(e as PointerEvent);
      const dx = p.x - start.x;
      const dy = p.y - start.y;
      far = Math.max(far, Math.hypot(dx, dy));
      gsap.set(code, { x: from.x + dx, y: from.y + dy });
      this.look({ x: (from.x + dx - this.L().main.x) / 300, y: -0.4 });
    };
    const up = () => {
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', up);
      target.removeEventListener('pointercancel', up);
      const { run, home } = this.L().code;
      const x = Number(gsap.getProperty(code, 'x'));
      const y = Number(gsap.getProperty(code, 'y'));
      // Un toque, o soltarlo más cerca de main que de su lugar: main lo lee.
      const nearer = Math.hypot(x - run.x, y - run.y) < Math.hypot(x - home.x, y - home.y);
      if (far < 8 || nearer) this.runCode();
      else
        this.anim(() => gsap.to(code, { ...home, duration: this.dur(0.5), ease: 'back.out(1.6)' }));
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', up);
    target.addEventListener('pointercancel', up);
  }

  protected runCode(): void {
    if (this.codeLine() >= 0) return;
    const code = this.codeEl()?.nativeElement;
    const { run } = this.L().code;
    if (code) this.holdCode(code);
    this.codeDone.set(false);
    this.codeLine.set(0);
    this.say('Leo línea por línea…');
    if (code) {
      this.anim(() => gsap.to(code, { ...run, duration: this.dur(0.45), ease: 'back.out(1.4)' }));
    }
    this.look({ x: 1, y: -0.7 });
    CODE_LINES.forEach((_, i) => {
      this.later(
        () => {
          this.codeLine.set(i);
          this.mark('code', `línea ${i + 1}`);
          this.nod();
        },
        450 + i * LINE_MS,
      );
    });
    this.later(
      () => {
        this.codeLine.set(-1);
        this.trace.update((t) => traceStop(t, performance.now()));
        this.codeDone.set(true);
        this.say('¡Listo! Una por vez.');
        this.codeHome = this.later(() => {
          this.codeHome = undefined;
          this.codeDone.set(false);
          const now = this.codeEl()?.nativeElement;
          if (now) {
            this.anim(() =>
              gsap.to(now, {
                ...this.L().code.home,
                duration: this.dur(0.6),
                ease: 'power2.inOut',
              }),
            );
          }
        }, 2400);
      },
      450 + CODE_LINES.length * LINE_MS,
    );
  }

  // ── Pintar ──
  protected repaint(): void {
    if (this.pending()) return;
    this.boxN = (this.boxN + 1) % BOXES.length;
    this.pending.set(BOXES[this.boxN]);
    this.paintFrom = performance.now();
    this.look({ x: 1, y: -0.6 });
    this.say('Estilo, layout, paint…');
  }

  // ── La tarea larga ──
  private dropBlock(): void {
    const block = this.blockEl()?.nativeElement;
    this.say('');
    if (!block) return;
    const { main } = this.L();
    // El bloque se apoya sobre la corona de main.
    const rest = main.y - 250 * main.s;
    if (this.calm) {
      gsap.set(block, { y: rest });
    } else {
      this.anim(() =>
        gsap.fromTo(
          block,
          { y: -300 },
          {
            y: rest,
            duration: 0.42,
            ease: 'power3.in',
            overwrite: true,
            onComplete: () => {
              // El golpe: main se aplasta, levanta polvo y queda quieto hasta terminar.
              this.squash.v += 9;
              this.dust();
              this.anim(() =>
                gsap.fromTo(
                  block,
                  { y: rest - 20 },
                  { y: rest, duration: 0.24, ease: 'power2.out' },
                ),
              );
            },
          },
        ),
      );
    }
    this.blinkCall?.pause();
  }

  private liftBlock(): void {
    const block = this.blockEl()?.nativeElement;
    if (block) {
      this.anim(() =>
        gsap.to(block, { y: -300, duration: this.dur(0.5), ease: 'back.in(1.6)', overwrite: true }),
      );
    }
    if (!this.calm) this.squash.v -= 4;
    this.blinkCall?.resume();
    this.say('¡Uf! Ya está');
  }

  // ── Main: vida, gestos y globos ──
  private life(): void {
    if (this.calm) return;
    const body = this.bodyEl().nativeElement;
    gsap.set(body, { svgOrigin: '0 0' });
    this.anim(() =>
      gsap.to(body, {
        scaleY: 1.025,
        scaleX: 0.99,
        duration: 1.3,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
      }),
    );
    const blink = () => {
      if (this.dead) return;
      if (!this.frozen()) {
        const lids = this.world().nativeElement.querySelectorAll('.in-h-lid');
        this.anim(() =>
          gsap
            .timeline()
            .to(lids, {
              scaleY: 0.1,
              transformOrigin: '50% 50%',
              duration: 0.05,
              ease: 'power1.in',
            })
            .to(lids, { scaleY: 1, duration: 0.08, ease: 'power1.out' }),
        );
      }
      this.blinkCall = gsap.delayedCall(2 + Math.random() * 3, blink);
    };
    this.blinkCall = gsap.delayedCall(1.5, blink);
  }

  /** Main asiente: una tarea, una línea, un paso de pintar. */
  private nod(): void {
    if (this.calm) return;
    this.anim(() =>
      gsap.fromTo(
        this.hopEl().nativeElement,
        { y: 0 },
        { keyframes: { y: [0, -14, 0] }, duration: 0.28, ease: 'power2.out', overwrite: true },
      ),
    );
    this.squash.v += 1.2;
  }

  private cheer(): void {
    if (this.calm) return;
    this.anim(() =>
      gsap.fromTo(
        this.hopEl().nativeElement,
        { y: 0 },
        {
          keyframes: { y: [0, -60, 0, -24, 0] },
          duration: 1,
          ease: 'power1.inOut',
          delay: 0.3,
          overwrite: true,
        },
      ),
    );
    const { main } = this.L();
    for (let i = 0; i < 8; i++) {
      this.later(
        () =>
          this.puff(
            main.x - 100 + i * 28,
            main.y - 230 * main.s - (i % 3) * 30,
            'dot',
            CONFETTI[i % CONFETTI.length],
          ),
        300 + i * 60,
      );
    }
  }

  /** Mira hacia una dirección (-1..1 en cada eje). */
  private look(dir: Pt): void {
    if (this.calm) return;
    const pupils = this.world().nativeElement.querySelectorAll('.in-h-pupil');
    const lim = (v: number) => Math.max(-1, Math.min(1, v));
    this.anim(() =>
      gsap.to(pupils, {
        x: lim(dir.x) * 5,
        y: lim(dir.y) * 4,
        duration: 0.3,
        ease: 'power2.inOut',
        overwrite: 'auto',
      }),
    );
  }

  /** Todo a su pose antes de cada paso: nada queda a medio camino. */
  private toRest(): void {
    this.squash.x = this.squash.v = 0;
    this.tilt.x = this.tilt.v = 0;
    gsap.set(this.hopEl().nativeElement, { y: 0 });
    const lids = this.world().nativeElement.querySelectorAll('.in-h-lid');
    gsap.set(lids, { scaleY: 1, transformOrigin: '50% 50%' });
    this.blinkCall?.resume();
  }

  private say(text: string): void {
    this.says.set(text);
    this.sayCall?.kill();
    if (text) this.sayCall = gsap.delayedCall(2.8, () => this.says.set(''));
  }

  /** Una pieza chica (un tilde, un corazón, un aro) que sube y se va. */
  private puff(x: number, y: number, kind: PuffKind, fill = PUFFS[kind].fill): void {
    if (this.calm || this.dead) return;
    const piece = document.createElementNS(NS, 'path');
    piece.setAttribute('d', PUFFS[kind].d);
    piece.style.fill = fill;
    piece.style.stroke = 'var(--ink)';
    piece.style.strokeWidth = '2.4px';
    this.fxEl().nativeElement.appendChild(piece);
    this.anim(() =>
      gsap.fromTo(
        piece,
        { opacity: 1, x, y, scale: 0.6, svgOrigin: '0 0' },
        {
          opacity: 0,
          y: y - 50,
          scale: 1.3,
          duration: 0.8,
          ease: 'power2.out',
          onComplete: () => piece.remove(),
        },
      ),
    );
  }

  private spark(event: PointerEvent, kind: PuffKind): void {
    const p = this.toWorld(event);
    this.puff(p.x, p.y, kind);
  }

  /** Polvo a los costados de los pies (el golpe del bloque). */
  private dust(): void {
    if (this.calm) return;
    const { main } = this.L();
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      const cx = main.x + side * 80 * main.s;
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', String(cx));
      c.setAttribute('cy', String(main.y - 6));
      c.setAttribute('r', String(8 + (i % 3) * 4));
      c.style.fill = 'var(--pp-line-soft)';
      c.style.stroke = 'var(--pp-line-strong)';
      c.style.strokeWidth = '1.5px';
      this.fxEl().nativeElement.appendChild(c);
      this.anim(() =>
        gsap.to(c, {
          x: side * (40 + i * 12),
          y: -20 - (i % 3) * 10,
          opacity: 0,
          scale: 1.6,
          svgOrigin: `${cx} ${main.y - 6}`,
          duration: 0.6,
          ease: 'power2.out',
          onComplete: () => c.remove(),
        }),
      );
    }
  }

  private toWorld(event: PointerEvent): Pt {
    const m = this.world().nativeElement.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }

  private dur(s: number): number {
    return this.calm ? 0 : s;
  }

  /** Toda animación entra al contexto de GSAP: al salir se desarma entera. */
  private anim(fn: () => unknown): void {
    if (this.gctx) this.gctx.add(fn);
    else fn();
  }

  private later(fn: () => void, ms: number): ReturnType<typeof setTimeout> {
    const t = setTimeout(() => {
      this.timers.delete(t);
      if (!this.dead) fn();
    }, ms);
    this.timers.add(t);
    return t;
  }

  /**
   * La hoja del código queda en manos de quien la agarró: se cancela la vuelta
   * a su lugar que quedó agendada al terminar la lectura anterior (si no, se
   * iba sola a mitad de la segunda lectura o peleaba con el arrastre).
   */
  private holdCode(code: Element): void {
    if (this.codeHome !== undefined) {
      clearTimeout(this.codeHome);
      this.timers.delete(this.codeHome);
      this.codeHome = undefined;
    }
    gsap.killTweensOf(code);
  }
}
