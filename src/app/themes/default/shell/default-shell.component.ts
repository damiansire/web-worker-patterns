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
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NavigationEnd,
  NavigationSkipped,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router';
import { filter, map } from 'rxjs';
import { ThemeService } from '../../../theming/theme.service';
import { StoryListComponent } from '../story/story-list.component';
import { StoryProgress } from '../story/story-progress.service';
import { StoryTally } from '../story/story-tally.service';

/** Nobody reads the question and answers it this fast: it is the second click of a double one. */
const DOUBLE_CLICK_MS = 600;

/**
 * Shell: the screen of what is being played, and the list of levels and lessons in a drawer that
 * opens over it only when it is asked for. With room, its button goes in the bar of the screen,
 * before the title; on a phone, in a bar of its own.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-shell',
  imports: [RouterOutlet, RouterLink, StoryListComponent],
  host: { '(document:keydown.escape)': 'closeDrawer()' },
  template: `
    <div class="sh" [class.is-side-open]="drawerOpen()">
      <header class="sh-top">
        <button
          #menu
          type="button"
          class="pp-btn pp-btn--icon sh-menu"
          [attr.aria-expanded]="drawerOpen()"
          aria-controls="sh-side"
          aria-label="Niveles y lecciones"
          (click)="drawerOpen.set(!drawerOpen())"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          <span class="sh-menu-name">Niveles</span>
        </button>
        <a class="sh-logo" [routerLink]="['/t', themeId()]" aria-label="Web Worker Patterns">
          <svg class="sh-logo-mark" viewBox="0 0 32 32" aria-hidden="true">
            <path class="sh-cube-top" d="M16 3l9 5-9 5-9-5z" />
            <path class="sh-cube-l" d="M7 8l9 5v9l-9-5z" />
            <path class="sh-cube-r" d="M25 8l-9 5v9l9-5z" />
            <path class="sh-cube-top sh-cube-w" d="M24 17l6 3.4-6 3.4-6-3.4z" />
            <path class="sh-cube-l sh-cube-w" d="M18 20.4l6 3.4v5.4l-6-3.4z" />
            <path class="sh-cube-r sh-cube-w" d="M30 20.4l-6 3.4v5.4l6-3.4z" />
          </svg>
          <span class="sh-logo-name">Web Worker <mark>Patterns</mark></span>
        </a>
      </header>

      <div class="sh-body">
        <button
          type="button"
          class="sh-scrim"
          tabindex="-1"
          aria-label="Cerrar la lista"
          (click)="drawerOpen.set(false)"
        ></button>
        <nav
          #side
          id="sh-side"
          class="sh-side"
          aria-label="Niveles y lecciones"
          [attr.inert]="drawerOpen() ? null : ''"
        >
          <default-story-list [hereId]="hereId()" />
          @if (progress.started()) {
            <div class="sh-reset">
              @if (confirming()) {
                <p>¿Borrar todo lo jugado?</p>
                <button type="button" class="pp-btn" (click)="ask(false)">No</button>
                <button type="button" class="pp-btn" (click)="reset()">Sí, borrar</button>
              } @else {
                <button type="button" class="sh-reset-ask" (click)="ask(true)">
                  Empezar de cero
                </button>
              }
            </div>
          }
        </nav>

        <main #screen class="sh-main" tabindex="-1" [attr.inert]="drawerOpen() ? '' : null">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styleUrl: './default-shell.component.scss',
})
export class DefaultShellComponent {
  protected readonly themeId = inject(ThemeService).activeId;
  protected readonly progress = inject(StoryProgress);

  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly screen = viewChild.required<ElementRef<HTMLElement>>('screen');
  private readonly side = viewChild.required<ElementRef<HTMLElement>>('side');
  private readonly menu = viewChild<ElementRef<HTMLElement>>('menu');
  /** The list is over the screen, which can't be used meanwhile. */
  protected readonly drawerOpen = signal(false);
  /** "Empezar de cero" pide confirmar: borra todo lo jugado. */
  protected readonly confirming = signal(false);
  private askedAt = 0;

  private readonly url = toSignal(
    this.router.events.pipe(
      // Skipped: the one chosen is the one on screen.
      filter((e) => e instanceof NavigationEnd || e instanceof NavigationSkipped),
      map(() => {
        // Elegir un nivel cierra el cajón.
        this.drawerOpen.set(false);
        // A new screen starts at its top, not where the previous one was left.
        this.screen().nativeElement.scrollTop = 0;
        this.toScreen();
        return this.router.url;
      }),
    ),
    { initialValue: this.router.url },
  );
  /** El nivel que está en pantalla (null en la portada). */
  protected readonly hereId = computed(
    () => /^\/t\/[^/?#]+\/example\/([^/?#]+)/.exec(this.url())?.[1] ?? null,
  );

  constructor() {
    inject(StoryTally).watch(inject(DestroyRef));

    // The list opens showing where you are, even if it is longer than the window.
    effect(() => {
      if (!this.hereId() || !this.drawerOpen()) return;
      requestAnimationFrame(() =>
        this.side()
          .nativeElement.querySelector('[aria-current]')
          ?.scrollIntoView({ block: 'nearest' }),
      );
    });
  }

  /**
   * The next Tab goes through what is on the screen, not through the whole list again. Once it is
   * drawn: under the drawer it doesn't take the focus.
   */
  private toScreen(): void {
    afterNextRender(() => this.screen().nativeElement.focus({ preventScroll: true }), {
      injector: this.injector,
    });
  }

  protected closeDrawer(): void {
    if (!this.drawerOpen()) return;
    this.drawerOpen.set(false);
    this.menu()?.nativeElement.focus();
  }

  /** The button that had the focus is gone: it goes to the one that takes its place. */
  protected ask(open: boolean): void {
    this.confirming.set(open);
    this.askedAt = performance.now();
    afterNextRender(
      () => {
        const button = this.side().nativeElement.querySelector<HTMLElement>('.sh-reset button');
        // It is always in sight: the list stays where it was.
        button?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  protected reset(): void {
    // With the letters very large, there is no room to put it anywhere else.
    const now = performance.now();
    if (now - this.askedAt < DOUBLE_CLICK_MS) {
      this.askedAt = now; // and there may be one more
      return;
    }
    this.progress.reset();
    this.confirming.set(false);
    this.drawerOpen.set(false);
    this.toScreen();
  }
}
