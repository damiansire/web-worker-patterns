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
import { LevelContext, Line, PRIMES_EXAMPLE, SCRIPTS } from './story.scripts';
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

/** Lo que el marco del escenario le tapa a la escena (px): las herramientas arriba, la leyenda abajo. */
const STAGE_INSETS = { top: 46, bottom: 34 } as const;

/** La estrella de cinco puntas, en un viewBox de -12 a 12. */
const STAR_PATH =
  'M0 -10.5L3.1 -3.6L10.6 -2.9L4.9 2.1L6.6 9.5L0 5.6L-6.6 9.5L-4.9 2.1L-10.6 -2.9L-3.1 -3.6Z';

/** Una cuenta de toques a main que un guion dejó corriendo (ver `LevelContext.touches`). */
interface TouchCount {
  kind: 'poke' | 'lift';
  n: number;
}

/**
 * Pantalla de un nivel con escena, como una lección: a la izquierda la hoja
 * con el escenario, a la derecha la guía.
 *  - Encabezado: dónde está el nivel, su nombre, lo que hay que resolver y un
 *    par de etiquetas (estrellas, caminos, pasos de código).
 *  - El escenario: la escena, en su tarjeta; main se puede tocar y arrastrar.
 *  - "Hilos del navegador": lo que hace cada hilo, en una cinta de tiempo
 *    (main, su fila de tareas, el worker y, si el nivel lo usa, el compositor).
 *  - La guía: la pregunta del nivel, lo que dice quien habla, qué hacer ahora
 *    y los botones para elegir un camino (al ganar, el de seguir).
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
    <article class="lv" [attr.data-chapter]="level().chapter" [class.is-won]="won()">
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
              @if (script().paths.length > 1) {
                <li class="pp-tag pp-tag--mint">{{ script().paths.length }} caminos</li>
              }
              <li class="pp-tag pp-tag--violet">{{ script().code.length }} pasos de código</li>
            </ul>
          </div>
          <p class="lv-sub">{{ script().problem.what }}</p>
        </header>

        <section class="pp-card lv-stage" aria-label="El escenario">
          <div class="jh lv-scene">
            <div #stage class="jh-stage">
              <div #scene class="jh-scene" aria-hidden="true"></div>
            </div>
          </div>
          <button type="button" class="pp-btn lv-tool lv-parts-open" (click)="parts.showModal()">
            <b aria-hidden="true">?</b> ¿Qué es cada cosa?
          </button>
          <div class="lv-tools">
            @if (won()) {
              <button type="button" class="pp-btn lv-tool" (click)="setWon(false)">
                ↺ Jugar otra vez
              </button>
            }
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
          <ul class="lv-legend" aria-hidden="true">
            <li><i data-who="main"></i>main</li>
            @if (hasWorker()) {
              <li><i data-who="worker"></i>worker</li>
            }
            <li><i data-who="frozen"></i>congelado</li>
          </ul>
        </section>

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
            <h2 id="lv-parts-title" class="lv-ask" tabindex="-1" autofocus>¿Qué es cada cosa?</h2>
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
        <section class="pp-card lv-guide" aria-labelledby="lv-ask">
          <div class="lv-guide-top">
            <span class="pp-kicker">{{ won() ? 'Problema resuelto' : 'El problema' }}</span>
            <span class="pp-tag pp-tag--loud" [class]="won() ? 'pp-tag--green' : 'pp-tag--red'">
              {{ won() ? 'Superado' : busy() ? 'En marcha' : 'Te toca' }}
            </span>
          </div>
          <h2 id="lv-ask" class="lv-ask">
            {{ won() ? '¡Nivel superado!' : script().problem.ask }}
          </h2>

          <div class="lv-talk" [attr.data-who]="caption().who">
            <p class="lv-sr" aria-live="polite">{{ caption().who }}: {{ caption().text }}</p>
            <span
              class="pp-tag lv-who"
              [class]="caption().who === 'main' ? 'pp-tag--peach' : 'pp-tag--violet'"
              aria-hidden="true"
            >
              {{ caption().who }}
            </span>
            @for (line of shownLine(); track line.text) {
              <p class="lv-line" aria-hidden="true">{{ line.text }}</p>
            }
          </div>

          <!-- Qué hacer ahora, en una línea: se rearma (y entra animada) al cambiar. -->
          @for (goal of goalLine(); track goal.text) {
            <div class="pp-callout lv-now" aria-live="polite">
              <span class="pp-callout-icon" aria-hidden="true">★</span>
              <p>{{ goal.text }}</p>
            </div>
          }

          <div class="lv-actions">
            @if (won()) {
              <a #nextBtn class="pp-btn pp-btn--pop pp-btn--block" [routerLink]="nextLink()">
                <span>
                  <b>{{ next() ? 'Siguiente:' : 'Listo:' }}</b>
                  {{ next()?.title ?? 'volver al inicio' }}
                </span>
                <span aria-hidden="true">→</span>
              </a>
            } @else {
              @for (c of choices(); track c.id) {
                <button
                  type="button"
                  class="pp-btn pp-btn--block"
                  [class.pp-btn--pop]="c.primary"
                  [disabled]="busy()"
                  (click)="run(c.id)"
                >
                  <span class="lv-choice">
                    <b>{{ c.label }}</b>
                    <small>{{ c.hint }}</small>
                    @if (c.done) {
                      <span class="lv-sr">, ya probado</span>
                    }
                  </span>
                  <span aria-hidden="true">{{ c.done ? '✓' : '→' }}</span>
                </button>
              }
            }
          </div>
        </section>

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
          @if (!won()) {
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
  private readonly nextBtn = viewChild<ElementRef<HTMLElement>>('nextBtn');
  private readonly sheetEl = viewChild.required<ElementRef<HTMLElement>>('sheet');

  protected readonly script = computed(() => SCRIPTS[this.level().scene as ScriptedScene]);
  protected readonly caption = signal<Line>({ who: 'main', text: '' });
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
  protected readonly busy = signal(false);
  protected readonly won = signal(false);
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
  /** Si en esta visita ya se eligió algún camino (antes de eso, el cartel invita a elegir). */
  private readonly tried = signal(false);
  /**
   * Qué hacer ahora, en una línea debajo del diálogo: primero elegir;
   * después, el reto del nivel; al ganar, la estrella que falta. En un arreglo
   * para rearmar el párrafo (y su entrada) cuando cambia.
   */
  protected readonly goalLine = computed(() => {
    const stars = this.stars();
    const missing = nextStar(stars);
    if (this.won())
      return [{ text: missing ? `Te falta: ${missing.text}` : '¡Las tres estrellas!' }];
    if (!this.tried()) {
      const choose = this.script().paths.length > 1 ? 'Elegí un camino' : 'Tocá el botón';
      return [{ text: `${choose} acá abajo. Mientras, podés tocar a main.` }];
    }
    const challenge = stars.find((s) => s.id === 'challenge');
    return challenge && !challenge.earned ? [{ text: `Reto: ${challenge.text}` }] : [];
  });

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
      this.caption.set(this.script().intro);
      // La escena se encuadra sola al cambiar de tamaño: solo hay que decirle
      // qué le tapa el marco del escenario.
      scene.frame(STAGE_INSETS);
      const ctx: LevelContext = {
        scene,
        ctl: this.ctl,
        stage: this.stageEl().nativeElement,
        narrate: (text, who = 'main') => {
          if (!this.dead) this.caption.set({ who, text });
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

  /** Gana (o vuelve a jugar): cambia la guía, aparece el código entero y main dice la lección. */
  protected setWon(won: boolean): void {
    this.won.set(won);
    // Al volver a jugar, las estrellas ya ganadas quedan quietas.
    if (!won) this.freshStars.set(new Set());
    if (won) {
      // Lo que faltaba del código aparece entero, en orden; main dice la lección.
      this.revealed.set(new Set(this.script().code.map((s) => s.id)));
      this.latestStep.set(null);
      this.caption.set({ who: 'main', text: this.script().lesson });
    }
    if (won) this.audio?.cue({ kind: 'win' });
    this.audio?.mood(won ? 'won' : 'main');
    if (!won) return;
    afterNextRender(
      () => {
        if (this.dead) return;
        this.nextBtn()?.nativeElement.focus({ preventScroll: true });
        // El código completo se lee desde arriba.
        this.sheetEl().nativeElement.scrollTo({ top: 0, behavior: 'smooth' });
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
    this.busy.set(true);
    this.tapePausedAt.set(null);
    this.audio?.cue({ kind: 'choose' });
    if (this.won()) this.setWon(false);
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
    this.caption.set(result.caption);
    if (result.completed) this.progress.completePath(id, pathId);
    if (result.challenge) this.progress.completeChallenge(id);
    const fresh = new Set([...this.earnedStars()].filter((star) => !starsBefore.has(star)));
    this.busy.set(false);
    // El "superado" vuelve con el camino del patrón o con una estrella
    // nueva (la del otro camino se gana después de haber superado el nivel).
    if (this.progress.isDone(id) && (path?.primary || fresh.size)) {
      if (!wasDone || fresh.size) ctx.scene.celebrate();
      // Un respiro para ver el festejo antes de cambiar la guía.
      setTimeout(() => {
        if (this.dead) return;
        this.freshStars.set(fresh);
        this.setWon(true);
      }, 900);
    }
  }

  private earnedStars(): ReadonlySet<StarId> {
    return new Set(
      this.stars()
        .filter((s) => s.earned)
        .map((s) => s.id),
    );
  }
}
