import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ExampleLayoutController } from '../../../core/presentation/example-layout.controller';
import { CodeFlavorService } from '../../../core/services/code-flavor.service';
import { ThemeService } from '../../../theming/theme.service';
import { DefaultButton } from '../primitives/default-button.component';
import { DefaultCodeBlock } from '../primitives/default-code-block.component';
import { DefaultCodeFlavor } from '../primitives/default-code-flavor.component';
import { findLevel, levelCrumb, previousLesson } from '../story/story.levels';
import { CloneCostDemo } from './demos/clone-cost-demo.component';
import { ErrorDemo } from './demos/error-demo.component';
import { FallbackDemo } from './demos/fallback-demo.component';
import { LifecycleDemo } from './demos/lifecycle-demo.component';
import { LimitsDemo } from './demos/limits-demo.component';
import { LostDemo } from './demos/lost-demo.component';
import { MessageDemo } from './demos/message-demo.component';
import { OffloadDemo } from './demos/offload-demo.component';
import { OffscreenDemo } from './demos/offscreen-demo.component';
import { PoolDemo } from './demos/pool-demo.component';
import { SearchDemo } from './demos/search-demo.component';
import { SharedMemoryDemo } from './demos/shared-memory-demo.component';
import { SharedWorkerDemo } from './demos/shared-worker-demo.component';
import { TransferDemo } from './demos/transfer-demo.component';
import { LessonCast } from './lesson-cast.component';
import { LessonComic } from './lesson-comic.component';
import { COMICS } from './lesson-comics';
import { LessonNotes } from './lesson-notes.component';
import { LessonStage } from './lesson-stage.service';
import { LessonWords } from './lesson-words.component';

/** What can be opened next to the toy: one at a time, and nothing to begin with. */
type Side = 'notes' | 'code';

/**
 * Default example layout: a lesson of the course (the levels that are not played in a
 * scene). It starts with the toy: main sitting on the edge of the demo, one short phrase and
 * a mission that marks itself. The words of the lesson are in sight; the long text and the
 * code wait behind two buttons and open next to the toy, or below it if there is no room.
 * Each demo is a component of its own (`demos/`) that tells the page what is going on
 * through `LessonStage`. The pieces (card, button, tag, callout) are the `pp-*` kit.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  selector: 'default-example-layout',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    DefaultButton,
    DefaultCodeBlock,
    DefaultCodeFlavor,
    LessonCast,
    LessonComic,
    LessonNotes,
    LessonWords,
    CloneCostDemo,
    ErrorDemo,
    FallbackDemo,
    LifecycleDemo,
    LimitsDemo,
    LostDemo,
    MessageDemo,
    OffloadDemo,
    OffscreenDemo,
    PoolDemo,
    SearchDemo,
    SharedMemoryDemo,
    SharedWorkerDemo,
    TransferDemo,
  ],
  providers: [ExampleLayoutController, LessonStage],
  template: `
    <article class="e-ex">
      @if (example(); as ex) {
        <div class="e-page" [class.is-open]="side()">
          <header class="e-head pp-bar">
            @if (where(); as at) {
              <p class="e-crumb">
                <span class="e-crumb-group">{{ at.group }} / </span>{{ at.place }}
              </p>
            }
            <h1 class="e-title">{{ level()?.title ?? content()?.title ?? ex.id }}</h1>
          </header>

          <section class="e-stage pp-iso-grid" aria-label="Para probar">
            <!-- @boundary aísla la demo: si algo tira al dibujarla, cae el @error de abajo
                 y el resto de la página (texto, código) sigue en pie. -->
            @boundary {
              <default-lesson-cast />
              <!-- tabindex=-1: destino del foco al reintentar (no entra en el orden de Tab). -->
              <div
                class="e-demo"
                tabindex="-1"
                role="region"
                aria-label="Demo interactiva"
                [class.e-demo--back]="demoBack()"
                [class.is-done]="stage.missionDone()"
                [class.pp-iced]="stage.stuck()"
              >
                @if (content()?.mission; as mission) {
                  <p class="e-mission" [class.is-done]="stage.missionDone()">
                    <span class="pp-check" aria-hidden="true" [class.is-on]="stage.missionDone()"
                      >✓</span
                    >
                    <span class="e-mission-what">
                      <b>{{ stage.missionDone() ? 'Hecha:' : 'Misión:' }}</b>
                      {{ stage.mission() ?? mission }}
                    </span>
                  </p>
                }
                @switch (ex.demo) {
                  @case ('message-exchange') {
                    <default-message-demo />
                  }
                  @case ('offload') {
                    <default-offload-demo />
                  }
                  @case ('offscreen-canvas') {
                    <default-offscreen-demo />
                  }
                  @case ('error-handling') {
                    <default-error-demo />
                  }
                  @case ('lifecycle') {
                    <default-lifecycle-demo />
                  }
                  @case ('transferable') {
                    <default-transfer-demo />
                  }
                  @case ('shared-worker') {
                    <default-shared-worker-demo />
                  }
                  @case ('worker-limits') {
                    <default-limits-demo />
                  }
                  @case ('worker-pool') {
                    <default-pool-demo />
                  }
                  @case ('search') {
                    <default-search-demo />
                  }
                  @case ('shared-memory') {
                    <default-shared-memory-demo />
                  }
                  @case ('degradation') {
                    <default-fallback-demo />
                  }
                  @case ('clone-cost') {
                    <default-clone-cost-demo />
                  }
                }
                <ng-container [ngTemplateOutlet]="wayOut" />
              </div>
            } @error (let reset = $reset) {
              <!-- El error original llega al ErrorHandler (consola); acá solo avisamos y
                   ofrecemos reintentar. -->
              <section class="pp-card e-crash" role="alert">
                <h2>Esta demo se rompió al dibujarse</h2>
                <p>
                  El error quedó contenido acá: el resto de la página sigue vivo. Es la misma idea
                  que el <code>onerror</code> de un worker, pero aplicada a la vista. El detalle
                  está en la consola.
                </p>
                <default-button variant="solid" (pressed)="retryDemo(reset)">
                  Reintentar la demo
                </default-button>
              </section>
              <ng-container [ngTemplateOutlet]="wayOut" />
            }
          </section>

          @if (content()?.terms; as terms) {
            <default-lesson-words class="e-words" [terms]="terms" />
          }

          <div class="e-more">
            @if (content()) {
              <button
                type="button"
                class="pp-btn e-more-btn"
                aria-controls="e-side"
                [attr.aria-expanded]="side() === 'notes'"
                (click)="toggle('notes', $event)"
              >
                La explicación
              </button>
            }
            @if (snippets().length) {
              <button
                type="button"
                class="pp-btn e-more-btn"
                aria-controls="e-side"
                [attr.aria-expanded]="side() === 'code'"
                (click)="toggle('code', $event)"
              >
                El código
              </button>
            }
          </div>

          <aside id="e-side" class="pp-card e-side" [hidden]="!side()">
            @if (side(); as open) {
              <div class="e-side-head">
                <h2 class="e-side-title" tabindex="-1">
                  {{ open === 'notes' ? 'La explicación' : 'El código' }}
                </h2>
                <button type="button" class="pp-btn" (click)="close()">Cerrar</button>
              </div>
              @if (open === 'notes') {
                @if (content(); as c) {
                  <default-lesson-notes [content]="c" />
                }
              } @else {
                <default-code-flavor />
                @if (comic(); as moments) {
                  <default-lesson-comic [comic]="moments" (find)="findInCode($event)" />
                  <h3 class="e-side-sub">El código entero</h3>
                }
                @for (snip of snippets(); track $index) {
                  <div class="e-snip">
                    @if (snip.note) {
                      <p class="e-snip-note">{{ snip.note }}</p>
                    }
                    <default-code-block
                      [label]="snip.file"
                      [code]="snip.code"
                      [badge]="snip.same ? 'igual en Angular' : null"
                      [mark]="$index === lookedIn() ? looked() : null"
                    />
                  </div>
                }
              }
            }
          </aside>
        </div>

        <!-- The way out is always in the same place. With the mission done, it turns green. -->
        <ng-template #wayOut>
          @if (level()) {
            <nav class="e-next" aria-label="Seguir el curso">
              @if (previous(); as prev) {
                <a
                  class="pp-btn e-next-back"
                  [routerLink]="linkTo(prev.id)"
                  [attr.aria-label]="'Anterior: ' + prev.title"
                  [title]="'Anterior: ' + prev.title"
                >
                  <span aria-hidden="true">←</span>
                </a>
              }
              @if (stage.missionDone()) {
                <a class="pp-btn pp-btn--pop e-next-go" [routerLink]="linkTo(stage.next().id)">
                  {{ stage.next().label }} <span aria-hidden="true">→</span>
                </a>
              } @else {
                <a class="e-next-skip" [routerLink]="linkTo(stage.next().id)">
                  Saltearla <span aria-hidden="true">→</span>
                </a>
              }
            </nav>
          }
        </ng-template>
      } @else {
        <div class="e-page">
          <header class="e-head pp-bar"><h1 class="e-title">Acá no hay nada</h1></header>
          <section class="e-stage e-lost pp-iso-grid" aria-label="Para seguir">
            <default-lesson-cast />
            <div class="e-demo"><default-lost-demo /></div>
          </section>
        </div>
      }
    </article>
  `,
  styleUrl: './default-example-layout.component.scss',
})
export class DefaultExampleLayoutComponent {
  /** Ejemplo a mostrar, por input. Si queda en `null`, el controller lo saca de la ruta. */
  readonly exampleId = input<string | null>(null);

  private readonly ctl = inject(ExampleLayoutController);
  protected readonly stage = inject(LessonStage);
  protected readonly example = this.ctl.example;
  protected readonly content = this.ctl.content;
  protected readonly snippets = this.ctl.snippets;

  /** El nivel de la historia que corresponde a este ejemplo: de ahí sale el nombre que se muestra. */
  protected readonly level = computed(() => findLevel(this.example()?.id ?? ''));
  protected readonly previous = computed(() => previousLesson(this.level()?.id ?? ''));
  /** Where it is: its group, and "Lección 1 de 5" (nothing if the example is not a level). */
  protected readonly where = computed(() => {
    const lv = this.level();
    if (!lv) return null;
    const [group, place] = levelCrumb(lv).split(' / ');
    return { group, place };
  });
  private readonly themeId = inject(ThemeService).activeId;
  protected linkTo(levelId?: string | null): string[] {
    return ['/t', this.themeId(), ...(levelId ? ['example', levelId] : [])];
  }

  /** What is open next to the toy. Another lesson starts with everything closed. */
  protected readonly side = linkedSignal<string, Side | null>({
    source: this.stage.id,
    computation: () => null,
  });
  private opener?: HTMLElement;

  private readonly flavor = inject(CodeFlavorService).flavor;
  /** What just happened, drawn, with the lines of the plain code: in Angular they are others. */
  protected readonly comic = computed(() =>
    this.flavor() === 'js' ? COMICS[this.stage.id()] : null,
  );
  /** What was touched in the comic, and the first file that has it. */
  protected readonly looked = linkedSignal<unknown, string | null>({
    source: this.comic,
    computation: () => null,
  });
  protected readonly lookedIn = computed(() => {
    const line = this.looked();
    return line ? this.snippets().findIndex(({ code }) => code.includes(line)) : -1;
  });

  /** La demo volvió de un reintento: anima su entrada (la carga inicial no). */
  protected readonly demoBack = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  constructor() {
    // Si se fija el ejemplo por input, el controller lo usa en vez de la ruta.
    effect(() => {
      const id = this.exampleId();
      if (id) {
        this.ctl.useExample(id);
      }
    });
  }

  protected toggle(side: Side, event: Event): void {
    if (this.side() === side) return this.close();
    this.opener = event.currentTarget as HTMLElement;
    this.side.set(side);
    this.afterDrawing(() => {
      this.find('.e-side-title')?.focus({ preventScroll: true });
      // Narrow, it opens below what was pressed: if that is near the bottom, the page goes to it.
      const panel = this.find('.e-side');
      if (panel && panel.getBoundingClientRect().top > innerHeight / 3) panel.scrollIntoView();
    });
  }

  protected close(): void {
    this.side.set(null);
    this.opener?.focus();
  }

  protected findInCode(text: string): void {
    this.looked.set(text);
    this.afterDrawing(() => {
      const line = this.find('.is-marked');
      line?.scrollIntoView({ block: 'center' });
      line?.focus({ preventScroll: true });
    });
  }

  /**
   * Reintenta la demo caída (`$reset` del @boundary) y devuelve el foco a la demo
   * remontada: sin esto, quien usa teclado queda en `<body>`.
   */
  protected retryDemo(reset: () => void): void {
    this.demoBack.set(true);
    reset();
    this.afterDrawing(() => this.find('.e-demo')?.focus());
  }

  private find(selector: string): HTMLElement | null {
    return this.host.nativeElement.querySelector<HTMLElement>(selector);
  }

  private afterDrawing(run: () => void): void {
    afterNextRender(run, { injector: this.injector });
  }
}
