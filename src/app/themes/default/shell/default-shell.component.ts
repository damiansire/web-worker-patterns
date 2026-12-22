import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { ThemeService } from '../../../theming/theme.service';
import { StoryProgress } from '../story/story-progress.service';
import { Chapter, LESSON_COUNT, PLAYABLE_COUNT } from '../story/story.levels';

/** From this width on, the level list is always at the side; narrower, it is a drawer. */
const SIDE_BY_SIDE = '(min-width: 1080px)';

/**
 * Shell: la barra de arriba (el nombre, las estrellas), la barra de niveles
 * al costado (los capítulos como carpetas, cada nivel con su estado) y la
 * pantalla que toque. Es el índice del curso: reemplaza al mapa.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-shell',
  imports: [RouterOutlet, RouterLink],
  template: `
    <div class="sh" [class.is-side-open]="sideOpen()">
      <header class="sh-top">
        @if (!wide()) {
          <button
            type="button"
            class="pp-btn pp-btn--icon"
            [attr.aria-expanded]="sideOpen()"
            aria-controls="sh-side"
            aria-label="Niveles"
            (click)="drawerOpen.set(!drawerOpen())"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
        }
        <a class="sh-logo" [routerLink]="['/t', themeId()]">
          <svg class="sh-logo-mark" viewBox="0 0 32 32" aria-hidden="true">
            <path class="sh-cube-top" d="M16 3l9 5-9 5-9-5z" />
            <path class="sh-cube-l" d="M7 8l9 5v9l-9-5z" />
            <path class="sh-cube-r" d="M25 8l-9 5v9l9-5z" />
            <path class="sh-cube-top sh-cube-w" d="M24 17l6 3.4-6 3.4-6-3.4z" />
            <path class="sh-cube-l sh-cube-w" d="M18 20.4l6 3.4v5.4l-6-3.4z" />
            <path class="sh-cube-r sh-cube-w" d="M30 20.4l-6 3.4v5.4l6-3.4z" />
          </svg>
          <span>Web Worker <mark>Patterns</mark></span>
        </a>
        <span class="sh-grow"></span>
        <span
          class="pp-tag pp-tag--sand"
          [attr.aria-label]="progress.stars() + ' de ' + progress.maxStars + ' estrellas'"
        >
          <svg class="sh-star" viewBox="-12 -12 24 24" aria-hidden="true">
            <path
              d="M0 -10.5L3.1 -3.6L10.6 -2.9L4.9 2.1L6.6 9.5L0 5.6L-6.6 9.5L-4.9 2.1L-10.6 -2.9L-3.1 -3.6Z"
            />
          </svg>
          {{ progress.stars() }} / {{ progress.maxStars }}
        </span>
      </header>

      <div class="sh-body">
        <button
          type="button"
          class="sh-scrim"
          tabindex="-1"
          aria-label="Cerrar niveles"
          (click)="drawerOpen.set(false)"
        ></button>
        <nav
          id="sh-side"
          class="sh-side"
          aria-label="Niveles"
          [attr.inert]="sideOpen() ? null : ''"
        >
          <p class="sh-side-head">
            <b>La historia de main</b>
            <span>{{ playableCount }} niveles y {{ lessonCount }} lecciones</span>
          </p>
          <ol class="sh-tree">
            @for (ch of tree(); track ch.key) {
              <li>
                <button
                  type="button"
                  class="sh-chapter"
                  [attr.aria-expanded]="ch.open"
                  (click)="toggle(ch.key)"
                >
                  <svg class="sh-caret" viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M4 2l4 4-4 4" />
                  </svg>
                  <svg class="sh-folder" viewBox="0 0 20 16" [attr.data-chapter]="ch.key">
                    <path d="M1.5 3.5h6l2 2h9v9h-17z" />
                  </svg>
                  <span class="sh-chapter-name">{{ ch.label }}</span>
                  <span class="sh-count">{{ ch.count }}</span>
                </button>
                @if (ch.open) {
                  <ol class="sh-levels">
                    @for (lv of ch.levels; track lv.id) {
                      <li>
                        @if (lv.state === 'locked') {
                          <span
                            class="sh-level"
                            data-state="locked"
                            [class.is-here]="lv.id === hereId()"
                            [attr.aria-label]="lv.title + ', bloqueado'"
                            title="Superá el nivel anterior para abrirlo"
                          >
                            <svg class="sh-ico" viewBox="0 0 16 16" aria-hidden="true">
                              <path d="M4 7.5h8v6H4zM5.8 7.5V5.2a2.2 2.2 0 0 1 4.4 0v2.3" />
                            </svg>
                            <span class="sh-level-name">{{ lv.title }}</span>
                          </span>
                        } @else {
                          <a
                            class="sh-level"
                            [routerLink]="['/t', themeId(), 'example', lv.id]"
                            [attr.data-state]="lv.state"
                            [class.is-here]="lv.id === hereId()"
                            [attr.aria-current]="lv.id === hereId() ? 'page' : null"
                          >
                            <svg class="sh-ico" viewBox="0 0 16 16" aria-hidden="true">
                              @switch (lv.state) {
                                @case ('done') {
                                  <path d="M3 8.5l3.2 3.2L13 4.8" />
                                }
                                @case ('lesson') {
                                  <path d="M4 1.8h5.2L12 4.6v9.6H4zM9 1.8v3h3" />
                                }
                                @default {
                                  <path d="M5 3.2l7.4 4.8L5 12.8z" />
                                }
                              }
                            </svg>
                            <span class="sh-level-name">{{ lv.title }}</span>
                            @if (lv.stars !== null) {
                              <span
                                class="sh-level-stars"
                                [attr.aria-label]="lv.stars + ' de 3 estrellas'"
                                >★ {{ lv.stars }}/3</span
                              >
                            }
                          </a>
                        }
                      </li>
                    }
                  </ol>
                }
              </li>
            }
          </ol>

          <section class="pp-card sh-progress" aria-label="Progreso">
            <p class="sh-progress-row">
              <b>Estrellas</b>
              <span>{{ progress.stars() }} / {{ progress.maxStars }}</span>
            </p>
            <div class="sh-bar" aria-hidden="true">
              <span [style.width.%]="(progress.stars() / progress.maxStars) * 100"></span>
            </div>
            @if (progress.started()) {
              @if (confirming()) {
                <p class="sh-reset-ask">¿Borrar todo lo jugado?</p>
                <div class="sh-reset-row">
                  <button type="button" class="pp-btn" (click)="reset()">Sí, borrar</button>
                  <button type="button" class="pp-btn" (click)="confirming.set(false)">No</button>
                </div>
              } @else {
                <button type="button" class="sh-reset" (click)="confirming.set(true)">
                  Empezar de cero
                </button>
              }
            }
          </section>
        </nav>

        <main #screen class="sh-main">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: [
    `
      .sh {
        --sh-top-h: 56px;
        --sh-side-w: 276px;
        display: grid;
        grid-template-rows: var(--sh-top-h) minmax(0, 1fr);
        height: 100dvh;
        background: var(--pp-paper);
        color: var(--ink);
        font-family: var(--font-body);
        font-size: 13px;
      }

      /* ─── Arriba ─── */
      .sh-top {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 0 14px;
        background-image: linear-gradient(rgba(255, 255, 255, 0.28), rgba(255, 255, 255, 0));
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.6),
          0 8px 18px -16px rgba(80, 60, 35, 0.45);
        position: relative;
        z-index: 3;
      }
      .sh-logo {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        color: var(--ink);
        font-size: 16px;
        font-weight: 800;
        letter-spacing: -0.01em;
        text-decoration: none;
        white-space: nowrap;
      }
      .sh-logo mark {
        padding: 0 2px;
        background: linear-gradient(transparent 58%, var(--pp-green-2) 58% 92%, transparent 92%);
        color: inherit;
      }
      .sh-logo-mark {
        width: 30px;
        height: 30px;
        flex: none;
        stroke: var(--ink);
        stroke-width: 1.4;
        stroke-linejoin: round;
      }
      .sh-cube-top {
        fill: var(--pp-peach);
      }
      .sh-cube-l {
        fill: var(--pp-peach-2);
      }
      .sh-cube-r {
        fill: #e8a268;
      }
      .sh-cube-top.sh-cube-w {
        fill: var(--pp-violet);
      }
      .sh-cube-l.sh-cube-w {
        fill: var(--pp-violet-2);
      }
      .sh-cube-r.sh-cube-w {
        fill: #a995e0;
      }
      .sh-grow {
        flex: 1;
      }
      .sh-star {
        width: 13px;
        height: 13px;
        fill: var(--pp-gold);
        stroke: var(--ink);
        stroke-width: 1.6;
        stroke-linejoin: round;
      }

      /* ─── Cuerpo: barra de niveles + pantalla ─── */
      .sh-body {
        position: relative;
        min-height: 0;
      }
      .sh-main {
        height: 100%;
        min-width: 0;
        overflow-y: auto;
        padding: 4px 12px 12px;
      }
      .sh-side {
        display: flex;
        flex-direction: column;
        gap: 8px;
        width: var(--sh-side-w);
        min-height: 0;
        padding: 8px 10px 12px 14px;
        overflow-y: auto;
        visibility: hidden;
        transform: translateX(-100%);
        transition:
          transform 0.22s ease,
          visibility 0s 0.22s;
      }
      .is-side-open .sh-side {
        visibility: visible;
        transform: none;
        transition: transform 0.22s ease;
      }
      .sh-scrim {
        display: none;
      }
      /* Wide: the list is always in sight, in its own column. */
      @media (min-width: 1080px) {
        .sh-body {
          display: grid;
          grid-template-columns: var(--sh-side-w) minmax(0, 1fr);
        }
        .sh-side {
          grid-column: 1;
        }
        .sh-main {
          grid-column: 2;
          height: auto;
          min-height: 0;
          padding-left: 4px;
        }
      }
      /* Angosto: la barra es un cajón que tapa la pantalla. */
      @media (max-width: 1079.98px) {
        .sh-side {
          position: absolute;
          z-index: 5;
          inset: 0 auto 0 0;
          max-width: 86vw;
          background: var(--pp-paper);
          border-right: 1.5px solid var(--ink);
          box-shadow: 3px 0 0 rgba(29, 27, 24, 0.14);
        }
        .is-side-open .sh-scrim {
          display: block;
          position: absolute;
          z-index: 4;
          inset: 0;
          border: 0;
          background: rgba(29, 27, 24, 0.28);
          cursor: default;
        }
      }
      @media (max-width: 480px) {
        .sh-top {
          gap: 8px;
          padding: 0 10px;
        }
        .sh-logo {
          gap: 7px;
          font-size: 14px;
        }
        .sh-logo-mark {
          width: 26px;
          height: 26px;
        }
        .sh-main {
          padding: 4px 8px 10px;
        }
      }
      /* The smallest phones: the name fits, the drawing next to it doesn't. */
      @media (max-width: 350px) {
        .sh-logo {
          font-size: 13px;
        }
        .sh-logo-mark {
          display: none;
        }
      }

      .sh-side-head {
        display: grid;
        gap: 2px;
        padding: 6px 4px 2px;
      }
      .sh-side-head b {
        font-size: 13.5px;
        font-weight: 800;
      }
      .sh-side-head span,
      .sh-count {
        color: var(--ink-muted);
        font-size: 11px;
      }
      .sh-tree,
      .sh-levels {
        list-style: none;
      }
      .sh-tree {
        flex: 1;
        display: grid;
        align-content: start;
        gap: 2px;
      }
      .sh-chapter {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        min-height: 32px;
        padding: 0 6px 0 2px;
        border: 0;
        border-radius: 8px;
        background: none;
        color: var(--ink);
        font: 700 13px/1.2 var(--font-body);
        text-align: left;
        cursor: pointer;
      }
      .sh-chapter:hover {
        background: rgba(80, 60, 35, 0.06);
      }
      .sh-chapter-name {
        flex: 1;
      }
      .sh-caret {
        width: 12px;
        height: 12px;
        flex: none;
        fill: none;
        stroke: var(--ink-muted);
        stroke-width: 1.6;
        stroke-linecap: round;
        stroke-linejoin: round;
        transition: transform 0.15s ease;
      }
      .sh-chapter[aria-expanded='true'] .sh-caret {
        transform: rotate(90deg);
      }
      .sh-folder {
        width: 19px;
        height: 15px;
        flex: none;
        fill: var(--pp-sand);
        stroke: var(--ink);
        stroke-width: 1.3;
        stroke-linejoin: round;
      }
      .sh-folder[data-chapter='prologue'] {
        fill: var(--pp-peach-2);
      }
      .sh-folder[data-chapter='understanding'] {
        fill: #f3d27a;
      }
      .sh-folder[data-chapter='communication'] {
        fill: #a9c8ee;
      }
      .sh-folder[data-chapter='optimization'] {
        fill: var(--pp-green-3);
      }
      .sh-folder[data-chapter='management'] {
        fill: var(--pp-violet-2);
      }
      .sh-folder[data-chapter='advanced'] {
        fill: #ee9c8f;
      }

      .sh-levels {
        display: grid;
        gap: 2px;
        margin: 2px 0 6px 12px;
        padding-left: 12px;
        border-left: 1px solid var(--pp-line-strong);
      }
      .sh-level {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 30px;
        padding: 3px 8px;
        border: 1.5px solid transparent;
        border-radius: 8px;
        color: var(--pp-ink-2);
        font-size: 12.5px;
        font-weight: 500;
        line-height: 1.25;
        text-decoration: none;
      }
      a.sh-level:hover {
        background: rgba(80, 60, 35, 0.06);
      }
      .sh-level.is-here {
        border-color: var(--ink);
        background: var(--pp-green);
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.55),
          var(--pp-pop);
        color: var(--ink);
        font-weight: 700;
      }
      .sh-level.is-here:hover {
        background: var(--pp-green);
      }
      .sh-level[data-state='locked']:not(.is-here) {
        color: var(--pp-muted-2);
        cursor: not-allowed;
      }
      .sh-level-name {
        flex: 1;
      }
      .sh-ico {
        width: 15px;
        height: 15px;
        flex: none;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.4;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .sh-level[data-state='done'] .sh-ico {
        stroke: var(--accent-ink);
        stroke-width: 2.2;
      }
      .sh-level-stars {
        flex: none;
        color: var(--ink-muted);
        font-size: 10.5px;
        font-weight: 600;
      }
      .is-here .sh-level-stars {
        color: var(--pp-ink-2);
      }

      .sh-progress {
        display: grid;
        gap: 8px;
        padding: 12px 14px;
        background: var(--pp-card-2);
      }
      .sh-progress-row {
        display: flex;
        justify-content: space-between;
        font-size: 12.5px;
      }
      .sh-progress-row span {
        font-weight: 700;
      }
      .sh-bar {
        height: 10px;
        border: 1px solid #5d564e;
        border-radius: 7px;
        background: var(--pp-well);
        overflow: hidden;
      }
      .sh-bar span {
        display: block;
        height: 100%;
        border-right: 1px solid #5d564e;
        background: var(--pp-green-2);
        transition: width 0.4s ease;
      }
      .sh-bar span[style*='width: 0%'] {
        border-right: 0;
      }
      .sh-reset {
        justify-self: start;
        padding: 0;
        border: 0;
        background: none;
        color: var(--ink-muted);
        font: 600 11.5px var(--font-body);
        text-decoration: underline;
        text-underline-offset: 3px;
        cursor: pointer;
      }
      .sh-reset:hover {
        color: var(--ink);
      }
      .sh-reset-ask {
        font-size: 12px;
        font-weight: 700;
      }
      .sh-reset-row {
        display: flex;
        gap: 8px;
      }
      .sh-reset-row .pp-btn {
        min-height: 28px;
        padding: 2px 10px;
        font-size: 12px;
      }

      @media (prefers-reduced-motion: reduce) {
        .sh-side,
        .sh-caret,
        .sh-bar span {
          transition: none;
        }
      }
    `,
  ],
})
export class DefaultShellComponent {
  protected readonly themeId = inject(ThemeService).activeId;
  protected readonly progress = inject(StoryProgress);
  protected readonly playableCount = PLAYABLE_COUNT;
  protected readonly lessonCount = LESSON_COUNT;

  private readonly router = inject(Router);
  private readonly screen = viewChild.required<ElementRef<HTMLElement>>('screen');
  private readonly sideBySide = matchMedia(SIDE_BY_SIDE);
  protected readonly wide = signal(this.sideBySide.matches);
  /** The drawer of the narrow layout. When the list fits at the side there is nothing to open. */
  protected readonly drawerOpen = signal(false);
  protected readonly sideOpen = computed(() => this.wide() || this.drawerOpen());
  /** "Empezar de cero" pide confirmar: borra todo lo jugado. */
  protected readonly confirming = signal(false);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => {
        // En angosto, elegir un nivel cierra el cajón.
        this.drawerOpen.set(false);
        // A new screen starts at its top, not where the previous one was left.
        this.screen().nativeElement.scrollTop = 0;
        return e.urlAfterRedirects;
      }),
    ),
    { initialValue: this.router.url },
  );
  /** El nivel que está en pantalla (null en la portada). */
  protected readonly hereId = computed(
    () => /^\/t\/[^/?#]+\/example\/([^/?#]+)/.exec(this.url())?.[1] ?? null,
  );

  /** Los capítulos que la persona abrió o cerró a mano; el resto sigue la regla de `tree`. */
  private readonly toggled = signal<ReadonlyMap<Chapter['key'], boolean>>(new Map());

  /**
   * El árbol de niveles. Un capítulo arranca abierto si tiene el nivel que
   * está en pantalla o el que toca jugar ahora; los demás, cerrados.
   */
  protected readonly tree = computed(() => {
    const here = this.hereId();
    const current = this.progress.current();
    const toggled = this.toggled();
    return this.progress.chapters().map((ch) => ({
      ...ch,
      open:
        toggled.get(ch.key) ?? (ch.key === current.chapter || ch.levels.some((l) => l.id === here)),
    }));
  });

  constructor() {
    const follow = (event: MediaQueryListEvent) => this.wide.set(event.matches);
    this.sideBySide.addEventListener('change', follow);
    inject(DestroyRef).onDestroy(() => this.sideBySide.removeEventListener('change', follow));
  }

  protected toggle(key: Chapter['key']): void {
    const open = this.tree().find((ch) => ch.key === key)?.open ?? false;
    this.toggled.update((prev) => new Map(prev).set(key, !open));
  }

  protected reset(): void {
    this.progress.reset();
    this.confirming.set(false);
  }
}
