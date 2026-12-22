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
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { inFlavor } from '../../../core/domain/examples/code-flavor';
import { ExampleLayoutController } from '../../../core/presentation/example-layout.controller';
import { CodeFlavorService } from '../../../core/services/code-flavor.service';
import { readStored, writeStored } from '../../../core/utils/safe-storage';
import { ThemeService } from '../../../theming/theme.service';
import { DefaultCodeBlock } from '../primitives/default-code-block.component';
import { DefaultCodeFlavor } from '../primitives/default-code-flavor.component';
import { createScene, Scene, SceneCue } from './scene/scene';
import { StoryProgress } from './story-progress.service';
import { StoryThreadsComponent } from './story-threads.component';
import { createLevelAudio, LevelAudio, SOUND_KEY } from './story.audio';
import { Level, levelCrumb, nextLevel, PROLOGUE_ID, ScriptedScene } from './story.levels';
import { SCREEN_PARTS } from './story.parts';
import { LevelContext, Line, PRIMES_EXAMPLE, SCRIPTS, Speaker } from './story.scripts';
import { countStars, nextStar, StarId } from './story.stars';
import {
  blip,
  emptyLog,
  endTask,
  enqueue,
  prune,
  startTask,
  take,
  TaskKind,
  ThreadLog,
} from './story.threads.logic';

/** Qué atiende main con cada pelota del malabar. */
const JUGGLED: readonly TaskKind[] = ['click', 'scroll', 'frame'];

/** Air around the scene (px) when the talk goes below it. */
const STAGE_INSETS = { top: 6, bottom: 6 } as const;
/** The same with the talk inside: more wall at each side, where the bubbles go. */
const TALK_INSETS = { top: 14, bottom: 14, wallLeft: 130, wallRight: 60 } as const;
/** From this size (px) the bubble fits next to main with letters big enough to read. */
const TALK_ROOM = { width: 1080, height: 560 } as const;

/** La estrella de cinco puntas, en un viewBox de -12 a 12. */
const STAR_PATH =
  'M0 -10.5L3.1 -3.6L10.6 -2.9L4.9 2.1L6.6 9.5L0 5.6L-6.6 9.5L-4.9 2.1L-10.6 -2.9L-3.1 -3.6Z';

/**
 * Where the level is: choosing an answer, the path running, the result told, or main's
 * explanation of it.
 */
type Phase = 'choose' | 'running' | 'result' | 'lesson';

/** Una cuenta de toques a main que un guion dejó corriendo (ver `LevelContext.touches`). */
interface TouchCount {
  kind: 'poke' | 'lift';
  n: number;
}

/**
 * Pantalla de un nivel con escena: a la izquierda la hoja con el escenario y la
 * charla, a la derecha el código y las estrellas.
 *  - Encabezado: dónde está el nivel, su nombre, lo que hay que resolver, las
 *    estrellas y el botón que explica qué es cada cosa.
 *  - El escenario: la escena, en su tarjeta; main se puede tocar y arrastrar.
 *  - The talk: main asks, you answer with a button, and whoever did the work tells
 *    how it went, in a bubble next to them. With room it goes inside the stage;
 *    otherwise right below it, with the tail pointing up at whoever talks.
 *  - "Hilos del navegador": lo que hace cada hilo, en una cinta de tiempo
 *    (main, su fila de tareas, el worker y, si el nivel lo usa, el compositor).
 *  - El código, paso a paso: cada pedazo aparece cuando pasa lo que hace.
 *  - Las estrellas del nivel, como una lista de metas.
 * Sin encapsulación: la escena crea su SVG por código y su CSS cuelga de `.jh`;
 * el de esta pantalla, de `.lv`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  selector: 'default-story-stage',
  imports: [RouterLink, DefaultCodeBlock, DefaultCodeFlavor, StoryThreadsComponent],
  providers: [ExampleLayoutController],
  template: `
    <article class="lv" [attr.data-chapter]="level().chapter" [attr.data-talking]="talking()">
      <div class="lv-sheet">
        <header class="lv-head">
          <p class="lv-crumb">{{ where() }}</p>
          <div class="lv-title-row">
            <h1 class="lv-title">{{ level().title }}</h1>
            <ul class="lv-tags" aria-label="Sobre este nivel">
              <li class="pp-tag pp-tag--sand">
                <svg class="lv-tag-star" viewBox="-12 -12 24 24" aria-hidden="true">
                  <path [attr.d]="starPath" />
                </svg>
                {{ starCount() }} / 3
              </li>
              @if (cleared()) {
                <li class="pp-tag pp-tag--green">Superado</li>
              }
            </ul>
            <div class="lv-tools">
              <button type="button" class="pp-btn lv-tool" (click)="parts.showModal()">
                <b class="lv-tool-mark" aria-hidden="true">?</b> ¿Qué es cada cosa?
              </button>
              @if (script().sound) {
                <button
                  type="button"
                  class="pp-btn pp-btn--icon lv-tool"
                  [attr.aria-pressed]="soundOn()"
                  [attr.aria-label]="
                    soundOn() ? 'Silenciar música y sonidos' : 'Activar música y sonidos'
                  "
                  [title]="soundOn() ? 'Silenciar' : 'Activar sonido'"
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
              }
            </div>
          </div>
          <p class="lv-sub">{{ script().problem.what }}</p>
        </header>

        <div #set class="lv-set" [class.is-inside]="inside()">
          <section class="pp-card lv-stage" aria-label="El escenario">
            <div class="jh lv-scene">
              <div #stage class="jh-stage">
                <div #scene class="jh-scene" aria-hidden="true"></div>
              </div>
            </div>
          </section>

          <!-- The talk: what is said, next to whoever says it, and what you can answer. -->
          <section class="lv-talk" aria-label="La charla" [attr.data-who]="caption().who">
            <p class="lv-sr" aria-live="polite">{{ spoken() }}</p>
            <div
              class="pp-bubble lv-bubble"
              [class.pp-bubble--violet]="caption().who === 'worker'"
              [class.pp-bubble--ice]="caption().who === 'frozen'"
              aria-hidden="true"
            >
              <svg class="pp-bubble-tail lv-tail" viewBox="0 0 80 40">
                <path d="M0 4L76 24L0 34" />
              </svg>
              @for (line of shownLine(); track line.text) {
                <div class="lv-words">
                  <p class="lv-line">{{ line.text }}</p>
                  @if (asking()) {
                    <p class="lv-ask">{{ script().problem.ask }}</p>
                  }
                </div>
              }
            </div>

            <div #answers class="lv-actions" role="group" aria-label="Tu respuesta">
              @switch (phase()) {
                @case ('result') {
                  <button #goOn type="button" class="pp-btn pp-btn--pop" (click)="explain()">
                    {{ script().why }}
                  </button>
                }
                @case ('lesson') {
                  <a #goOn class="pp-btn pp-btn--pop" [routerLink]="nextLink()">
                    <span>
                      <b>{{ next() ? 'Siguiente:' : 'Listo:' }}</b>
                      {{ next()?.title ?? 'volver al inicio' }}
                    </span>
                    <span aria-hidden="true">→</span>
                  </a>
                  <button type="button" class="pp-btn" (click)="again()">
                    {{ starCount() < 3 ? 'Otra vez: me falta una estrella' : 'Otra vez' }}
                  </button>
                }
                @default {
                  @for (c of choices(); track c.id) {
                    <!-- aria-disabled, not disabled: the focus stays here while the path runs. -->
                    <button
                      type="button"
                      class="pp-btn"
                      [class.pp-btn--pop]="c.primary"
                      [attr.aria-disabled]="busy() || null"
                      (click)="run(c.id)"
                    >
                      {{ c.label }}
                      @if (c.done) {
                        <span aria-hidden="true">✓</span>
                        <span class="lv-sr">, ya probado</span>
                      }
                    </button>
                  }
                }
              }
            </div>
          </section>
        </div>

        <story-threads
          class="pp-card lv-threads"
          [log]="threadLog()"
          [hasWorker]="hasWorker()"
          [compositor]="script().compositor ?? null"
          [(pausedAt)]="tapePausedAt"
        />

        <!-- A native dialog: Escape, the focus and the backdrop come with it. -->
        <dialog #parts class="pp-card lv-parts" aria-labelledby="lv-parts-title" closedby="any">
          <div class="lv-parts-body">
            <!-- Focus starts here: on the button below, a phone would open the card at its end. -->
            <h2 id="lv-parts-title" class="lv-parts-title" tabindex="-1" autofocus>
              ¿Qué es cada cosa?
            </h2>
            <dl class="lv-parts-list">
              @for (p of screenParts(); track p.id) {
                <div>
                  <dt><i [attr.data-part]="p.id" aria-hidden="true"></i>{{ p.name }}</dt>
                  <dd>{{ p.what }}</dd>
                </div>
              }
            </dl>
            <button type="button" class="pp-btn pp-btn--pop" (click)="parts.close()">
              Entendido
            </button>
          </div>
        </dialog>
      </div>

      <div class="lv-side">
        <section #sheet class="pp-card lv-code" aria-labelledby="lv-code-title">
          <div class="lv-code-head">
            <h2 id="lv-code-title" class="pp-kicker">El código</h2>
            <span class="lv-code-count">{{ steps().length }} / {{ script().code.length }}</span>
            <default-code-flavor class="lv-code-flavor" />
          </div>
          @if (steps().length) {
            <ol class="lv-steps">
              @for (s of steps(); track s.id) {
                <li class="lv-step" [class.is-new]="s.id === latestStep()" [attr.data-step]="s.id">
                  <p class="lv-step-note">
                    <b class="lv-step-n">{{ $index + 1 }}</b>
                    <span>{{ s.note }}</span>
                  </p>
                  <default-code-block
                    [label]="s.file"
                    [code]="s.code"
                    [badge]="s.same ? 'igual en Angular' : null"
                  />
                </li>
              }
            </ol>
          }
          @if (steps().length < script().code.length) {
            <p class="lv-steps-more">
              {{
                steps().length
                  ? 'Seguí jugando: el código se arma con lo que va pasando.'
                  : 'Todavía vacío. Cuando juegues, cada pedazo aparece en el momento en que se usa.'
              }}
            </p>
          }
        </section>

        <section class="pp-card lv-goals" aria-labelledby="lv-goals-title">
          <h2 id="lv-goals-title" class="pp-kicker">Estrellas del nivel</h2>
          <ul class="lv-stars" [attr.aria-label]="starCount() + ' de 3 estrellas'">
            @for (s of stars(); track s.id) {
              <li
                class="lv-star"
                [class.is-earned]="s.earned"
                [class.is-new]="freshStars().has(s.id)"
                [class.is-next]="s.id === missing()"
              >
                <span class="pp-check" [class.is-on]="s.earned" aria-hidden="true">✓</span>
                <span>{{ s.text }}</span>
              </li>
            }
          </ul>
        </section>
      </div>
    </article>
  `,
  styleUrls: ['./scene/scene.scss', './story-stage.component.scss'],
})
export class StoryStageComponent {
  readonly level = input.required<Level>();

  private readonly ctl = inject(ExampleLayoutController);
  private readonly progress = inject(StoryProgress);
  private readonly injector = inject(Injector);
  protected readonly themeId = inject(ThemeService).activeId;
  private readonly sceneHost = viewChild.required<ElementRef<HTMLElement>>('scene');
  private readonly stageEl = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly setEl = viewChild.required<ElementRef<HTMLElement>>('set');
  private readonly answersEl = viewChild.required<ElementRef<HTMLElement>>('answers');
  private readonly goOnEl = viewChild<ElementRef<HTMLElement>>('goOn');
  private readonly sheetEl = viewChild.required<ElementRef<HTMLElement>>('sheet');

  protected readonly script = computed(() => SCRIPTS[this.level().scene as ScriptedScene]);
  protected readonly caption = signal<Line>({ who: 'main', text: '' });
  protected readonly phase = signal<Phase>('choose');
  protected readonly busy = computed(() => this.phase() === 'running');
  /** Who is moving their mouth right now. */
  protected readonly talking = signal<Speaker | null>(null);
  private talkTimer = 0;
  /** Whether the talk fits inside the stage, next to main. */
  protected readonly inside = signal(false);
  /** Lo que hizo cada hilo (panel "Hilos del navegador"). */
  protected readonly threadLog = signal<ThreadLog>(emptyLog());
  /** Cuándo quedó quieta la cinta de los hilos (null: en vivo). */
  protected readonly tapePausedAt = signal<number | null>(null);
  /** Lo último que contó el guion a los hilos: hasta ahí se rebobina al terminar. */
  private lastThreadEvent = 0;
  /** El nivel tiene worker si alguna opción se elige en su puerta. */
  protected readonly hasWorker = computed(() => this.script().paths.some((p) => p.at === 'door'));
  /** Los pasos del código que ya aparecieron, en el orden del guion; el último, resaltado. */
  private readonly revealed = signal<ReadonlySet<string>>(new Set());
  protected readonly latestStep = signal<string | null>(null);
  private readonly code = inject(CodeFlavorService);
  protected readonly steps = computed(() => {
    const shown = this.revealed();
    const flavor = this.code.flavor();
    return this.script()
      .code.filter((s) => shown.has(s.id))
      .map((s) => ({ id: s.id, note: s.note, ...inFlavor(s, flavor) }));
  });
  /** What the "¿Qué es cada cosa?" card explains in this level. */
  protected readonly screenParts = computed(
    () => SCREEN_PARTS[this.level().scene as ScriptedScene],
  );
  /** Música y efectos: preferencia de la persona, recordada entre visitas. */
  protected readonly soundOn = signal(readStored(SOUND_KEY) !== 'off');
  /** La línea del diálogo, en un arreglo para rearmar el párrafo (y su entrada) en cada cambio. */
  protected readonly shownLine = computed(() => [{ text: this.caption().text }]);

  protected readonly starPath = STAR_PATH;
  /** Las tres estrellas del nivel, ganadas o no. */
  protected readonly stars = computed(() => this.progress.starsOf(this.level()) ?? []);
  protected readonly starCount = computed(() => countStars(this.stars()));
  /** Las que se ganaron en el último intento: entran con un salto. */
  protected readonly freshStars = signal<ReadonlySet<StarId>>(new Set());
  /** Whether an answer was already given in this round: main asks only once. */
  private readonly tried = signal(false);
  protected readonly asking = computed(() => this.phase() === 'choose' && !this.tried());
  /** The talk for a screen reader: who says it, the line and, if main is asking, the question. */
  protected readonly spoken = computed(() => {
    const { who, text } = this.caption();
    const ask = this.asking() ? ` ${this.script().problem.ask}` : '';
    return who === 'frozen' ? text : `${who}: ${text}${ask}`;
  });
  protected readonly cleared = computed(() => this.progress.isDone(this.level().id));
  /** The star to go for now: marked in the list. */
  protected readonly missing = computed(() => nextStar(this.stars())?.id ?? null);
  /** Los caminos del nivel, con si ya se recorrieron. */
  protected readonly choices = computed(() =>
    this.script().paths.map((p) => ({
      ...p,
      done: this.progress.isPathDone(this.level().id, p.id),
    })),
  );
  /** Calma: la escena no anima sus saltos. */
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Dónde está el nivel: "01. Entender / Nivel 1 / 3". */
  protected readonly where = computed(() => levelCrumb(this.level()));
  protected readonly next = computed(() => nextLevel(this.level().id));
  protected readonly nextLink = computed(() => {
    const nx = this.next();
    return nx ? ['/t', this.themeId(), 'example', nx.id] : ['/t', this.themeId()];
  });

  private scene?: Scene;
  private ctx?: LevelContext;
  private audio: LevelAudio | null = null;
  private dead = false;
  private readonly owned = new Set<{ terminate(): void }>();
  /** Las cuentas de toques que el guion dejó corriendo en este intento. */
  private readonly touchCounts = new Set<TouchCount>();

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const lv = this.level();
      // El prólogo no es un ejemplo del catálogo: su código es el de los primos.
      this.ctl.useExample(lv.id === PROLOGUE_ID ? PRIMES_EXAMPLE : lv.id);
      const scene = createScene(this.sceneHost().nativeElement, this.calm);
      this.scene = scene;
      this.say(this.script().intro);
      scene.onView(() => this.placeTalk());
      scene.frame(STAGE_INSETS);
      const ctx: LevelContext = {
        scene,
        ctl: this.ctl,
        stage: this.stageEl().nativeElement,
        narrate: (text, who = 'main') => {
          if (!this.dead) this.say({ who, text });
        },
        own: (worker) => {
          this.owned.add(worker);
          return worker;
        },
        music: (mood) => this.audio?.mood(mood),
        threads: {
          work: (lane, label) => {
            let id = 0;
            this.tapePausedAt.set(null);
            this.updateThreads((log, now) => {
              const started = startTask(log, lane, 'long', label, now);
              id = started.id;
              return started.log;
            });
            return () => this.updateThreads((log, now) => endTask(log, id, now));
          },
          blip: (lane, kind, label = '') =>
            this.updateThreads((log, now) => blip(log, lane, kind, label, now)),
          enqueue: (kind, arrived) => {
            let id = 0;
            this.updateThreads((log) => {
              const queued = enqueue(log, kind, arrived);
              id = queued.id;
              return queued.log;
            });
            return id;
          },
          take: (id, label, at) => {
            this.updateThreads((log, now) => take(log, id, label, at ?? now), false);
            // Si pasó antes (la escena lo repite despacio), cuenta la hora real.
            this.lastThreadEvent = Math.max(this.lastThreadEvent, at ?? performance.now());
          },
        },
        code: (stepId) => this.showStep(stepId),
        touches: (kind = 'poke') => {
          const count: TouchCount = { kind, n: 0 };
          this.touchCounts.add(count);
          return () => count.n;
        },
      };
      // Con la cinta en pausa no se anota el malabar: quedaría en el futuro.
      scene.onJuggle((ball) => {
        if (this.tapePausedAt() !== null) return;
        this.updateThreads((log, now) => blip(log, 'main', JUGGLED[ball], '', now), false);
      });
      if (this.script().sound) this.audio = createLevelAudio(!this.soundOn());
      scene.onCue((cue) => {
        this.audio?.cue(cue);
        this.countTouch(cue);
      });
      this.ctx = ctx;
      const teardown = this.script().setup?.(ctx);
      destroyRef.onDestroy(() => teardown?.());
    });
    destroyRef.onDestroy(() => {
      this.dead = true;
      clearTimeout(this.talkTimer);
      for (const w of this.owned) w.terminate();
      this.scene?.destroy();
      this.audio?.destroy();
    });
  }

  /**
   * Suma un toque a main a las cuentas que el guion dejó corriendo. Sin
   * movimiento la escena no deja arrastrar a main: ahí un toque vale por
   * levantarlo, para que ningún reto quede imposible.
   */
  private countTouch(cue: SceneCue): void {
    const poke = cue.kind === 'poke' && cue.who === 'main';
    if (!poke && cue.kind !== 'lift') return;
    for (const count of this.touchCounts) {
      if (cue.kind === count.kind || (poke && this.calm)) count.n++;
    }
  }

  private updateThreads(
    change: (log: ThreadLog, now: number) => ThreadLog,
    fromScript = true,
  ): void {
    if (this.dead) return;
    const now = performance.now();
    if (fromScript) this.lastThreadEvent = now;
    // Con la cinta en pausa se poda respecto de la hora en que quedó quieta:
    // si no, lo que se está mirando se borraba a los pocos segundos.
    this.threadLog.update((log) => prune(change(log, now), this.tapePausedAt() ?? now));
  }

  /** Muestra un paso del código (si ya estaba, lo vuelve a resaltar) y baja la hoja hasta él. */
  private showStep(stepId: string): void {
    if (this.dead || !this.script().code.some((s) => s.id === stepId)) return;
    this.revealed.update((shown) => new Set(shown).add(stepId));
    this.latestStep.set(stepId);
    afterNextRender(
      () => {
        if (this.dead) return;
        // Solo se mueve la hoja por dentro: scrollIntoView movería la pantalla
        // entera en angosto y se perdería la escena.
        const sheet = this.sheetEl().nativeElement;
        const step = sheet.querySelector<HTMLElement>(`[data-step="${stepId}"]`);
        if (step && sheet.scrollHeight > sheet.clientHeight) {
          // The head of the card stays on top (sticky): the step stops right below it.
          const head = sheet.querySelector<HTMLElement>('.lv-code-head')?.offsetHeight ?? 0;
          sheet.scrollTo({ top: step.offsetTop - head - 10, behavior: 'smooth' });
        }
      },
      { injector: this.injector },
    );
  }

  protected toggleSound(): void {
    const on = !this.soundOn();
    this.soundOn.set(on);
    writeStored(SOUND_KEY, on ? 'on' : 'off');
    this.audio?.setMuted(!on);
  }

  /** Someone says a line: the bubble goes next to them and their mouth moves for a while. */
  private say(line: Line): void {
    this.caption.set(line);
    clearTimeout(this.talkTimer);
    if (line.who === 'frozen' || this.calm) {
      this.talking.set(null);
      return;
    }
    this.talking.set(line.who);
    this.talkTimer = setTimeout(
      () => this.talking.set(null),
      Math.min(2600, 500 + line.text.length * 18),
    );
  }

  /**
   * Puts the talk where it goes. The scene says how it is framed (where its origin is and
   * how much a unit of the drawing measures) and the stylesheet places the bubble with that.
   */
  private placeTalk(): void {
    const scene = this.scene;
    if (!scene || this.dead) return;
    const set = this.setEl().nativeElement;
    const inside =
      innerWidth > 900 &&
      set.clientWidth >= TALK_ROOM.width &&
      set.clientHeight >= TALK_ROOM.height;
    if (inside !== this.inside()) {
      this.inside.set(inside);
      scene.frame(inside ? TALK_INSETS : STAGE_INSETS); // calls back here
      return;
    }
    const origin = scene.toScreen(0, 0);
    set.style.setProperty('--x0', `${origin.x.toFixed(1)}px`);
    set.style.setProperty('--y0', `${origin.y.toFixed(1)}px`);
    set.style.setProperty('--u', `${((scene.toScreen(1000, 0).x - origin.x) / 1000).toFixed(4)}px`);
  }

  /** "¿Por qué?": main explains it, the rest of the code shows up and you can move on. */
  protected explain(): void {
    this.phase.set('lesson');
    this.revealed.set(new Set(this.script().code.map((s) => s.id)));
    this.latestStep.set(null);
    this.say({ who: 'main', text: this.script().lesson });
    this.focusReply(() => this.goOnEl()?.nativeElement);
    // The whole code is read from its beginning.
    this.sheetEl().nativeElement.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** From the top: main asks again. The stars already earned stay still. */
  protected again(): void {
    this.phase.set('choose');
    this.tried.set(false);
    this.freshStars.set(new Set());
    this.audio?.mood('main');
    this.say(this.script().intro);
    this.focusReply(() => this.answersEl().nativeElement.querySelector('button'));
  }

  /** The answers changed: the focus goes to the first of the new ones. */
  private focusReply(reply: () => HTMLElement | null | undefined): void {
    afterNextRender(
      () => {
        if (!this.dead) reply()?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  protected async run(pathId: string): Promise<void> {
    const ctx = this.ctx;
    if (this.busy() || !ctx) return;
    const id = this.level().id;
    const path = this.script().paths.find((p) => p.id === pathId);
    const wasDone = this.progress.isDone(id);
    const starsBefore = this.earnedStars();
    this.tried.set(true);
    this.phase.set('running');
    this.tapePausedAt.set(null);
    this.audio?.cue({ kind: 'choose' });
    const result = await this.script().run(pathId, ctx);
    this.touchCounts.clear();
    // La cinta se rebobina y queda quieta en lo que pasó, para leerlo.
    if (this.lastThreadEvent) {
      this.tapePausedAt.set(Math.min(performance.now(), this.lastThreadEvent + 1200));
    }
    this.audio?.mood('main');
    for (const w of this.owned) w.terminate();
    this.owned.clear();
    if (this.dead) return;
    if (result.completed) this.progress.completePath(id, pathId);
    const next = this.progress.isDone(id) ? '' : (result.next ?? '');
    this.say({ ...result.caption, text: `${result.caption.text} ${next}`.trim() });
    if (result.challenge) this.progress.completeChallenge(id);
    const fresh = new Set([...this.earnedStars()].filter((star) => !starsBefore.has(star)));
    this.freshStars.set(fresh);
    // Main has something to explain after the path of the pattern, or after a new star
    // (the one of the other path is earned once the level is already cleared).
    if (!this.progress.isDone(id) || !(path?.primary || fresh.size)) {
      this.phase.set('choose');
      return;
    }
    if (!wasDone || fresh.size) ctx.scene.celebrate();
    this.phase.set('result');
    // The jingle comes after the cheers, unless another round has already started.
    setTimeout(() => {
      if (this.dead || this.busy() || this.phase() === 'choose') return;
      this.audio?.cue({ kind: 'win' });
      this.audio?.mood('won');
    }, 900);
    this.focusReply(() => this.goOnEl()?.nativeElement);
  }

  private earnedStars(): ReadonlySet<StarId> {
    return new Set(
      this.stars()
        .filter((s) => s.earned)
        .map((s) => s.id),
    );
  }
}
