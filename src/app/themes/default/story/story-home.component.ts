import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ThemeService } from '../../../theming/theme.service';
import { createScene } from './scene/scene';
import { StoryProgress } from './story-progress.service';
import { LESSON_COUNT, PLAYABLE_COUNT } from './story.levels';

/** Lo que el marco del escenario le tapa a la escena (px): abajo va la pista. */
const STAGE_INSETS = { top: 10, bottom: 36 } as const;

/** Cómo se juega un nivel, en tres pasos. */
const HOW = [
  { title: 'Elegí', text: 'quién hace el trabajo pesado: main o un worker.' },
  { title: 'Mirá', text: 'qué le pasa a main y qué hace cada hilo.' },
  { title: 'Leé', text: 'el código que lo hizo, en JavaScript o en Angular.' },
] as const;

/**
 * La portada: de qué se trata, main en vivo (se lo puede tocar y arrastrar,
 * igual que en los niveles), el botón para jugar el nivel que toca y los
 * capítulos con sus niveles. El índice completo está siempre en la barra del
 * costado; acá va lo mismo en grande, para quien llega por primera vez.
 * Sin encapsulación: la escena crea su SVG por código y su CSS cuelga de `.jh`;
 * el de esta pantalla, de `.hm`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  selector: 'default-story-home',
  imports: [RouterLink],
  template: `
    <article class="hm">
      <div class="hm-sheet">
        <div class="hm-top">
          <header class="hm-head">
            <p class="hm-crumb">Web Worker Patterns / Un curso que se juega</p>
            <h1 class="hm-title">La historia de main</h1>
            <p class="hm-sub">Ayudá a main a no congelarse.</p>
            <p class="hm-pitch">
              Main es el hilo principal de tu página: atiende los clics, el scroll y las
              animaciones, de a una cosa por vez. Si le cae un trabajo largo, la página se congela
              hasta que termina.
            </p>
            <p class="hm-pitch">
              Un worker es otro hilo: hace ese trabajo aparte y main queda libre. Acá los dos son de
              verdad, así que cuando la página se congela, se congela en serio.
            </p>
            <ul class="hm-tags" aria-label="Sobre el curso">
              <li class="pp-tag pp-tag--sand">{{ playableCount }} niveles para jugar</li>
              <li class="pp-tag pp-tag--mint">{{ lessonCount }} lecciones para leer y probar</li>
            </ul>
            <a
              class="pp-btn pp-btn--pop hm-play"
              [routerLink]="['/t', themeId(), 'example', progress.current().id]"
            >
              <span>
                <b>{{ progress.started() ? 'Seguir:' : 'Jugar:' }}</b>
                {{ progress.current().title }}
              </span>
              <span aria-hidden="true">→</span>
            </a>
          </header>

          <section class="pp-card hm-stage" aria-label="main, el hilo principal">
            <div class="jh hm-scene">
              <div class="jh-stage">
                <div #scene class="jh-scene" aria-hidden="true"></div>
              </div>
            </div>
            <p class="hm-hint">Tocá a main, o arrastralo: responde mientras no esté congelado.</p>
          </section>
        </div>

        <ol class="pp-card hm-how" aria-label="Cómo se juega">
          @for (step of how; track step.title) {
            <li>
              <span class="hm-how-n" aria-hidden="true">{{ $index + 1 }}</span>
              <p>
                <b>{{ step.title }}</b> {{ step.text }}
              </p>
            </li>
          }
        </ol>

        <div class="hm-kicker">
          <h2 class="pp-kicker">Los capítulos</h2>
          <p>
            Los niveles se juegan en orden y dan estrellas. Las lecciones se leen y se prueban en
            cualquier orden.
          </p>
        </div>
        <ol class="hm-chapters">
          @for (ch of progress.chapters(); track ch.key) {
            <li class="pp-card hm-chapter">
              <h3 class="hm-chapter-head">
                <svg class="hm-folder" viewBox="0 0 20 16" [attr.data-chapter]="ch.key">
                  <path d="M1.5 3.5h6l2 2h9v9h-17z" />
                </svg>
                <span>{{ ch.label }}</span>
                <small>{{ ch.count }}</small>
              </h3>
              <ul class="hm-levels">
                @for (lv of ch.levels; track lv.id) {
                  <li>
                    @if (lv.state === 'locked') {
                      <span class="hm-level" data-state="locked">
                        <span class="pp-check" aria-hidden="true"></span>
                        <span class="hm-level-name">{{ lv.title }}</span>
                        <small>bloqueado</small>
                      </span>
                    } @else {
                      <a
                        class="hm-level"
                        [attr.data-state]="lv.state"
                        [routerLink]="['/t', themeId(), 'example', lv.id]"
                      >
                        @if (lv.state === 'lesson') {
                          <svg class="hm-doc" viewBox="0 0 16 16" aria-hidden="true">
                            <path d="M4 1.8h5.2L12 4.6v9.6H4zM9 1.8v3h3" />
                          </svg>
                        } @else {
                          <span
                            class="pp-check"
                            [class.is-on]="lv.state === 'done'"
                            aria-hidden="true"
                            >✓</span
                          >
                        }
                        <span class="hm-level-name">{{ lv.title }}</span>
                        @if (lv.stars !== null) {
                          <small [attr.aria-label]="lv.stars + ' de 3 estrellas'">
                            ★ {{ lv.stars }}/3
                          </small>
                        }
                      </a>
                    }
                  </li>
                }
              </ul>
            </li>
          }
        </ol>
      </div>
    </article>
  `,
  styleUrls: ['./scene/scene.scss', './story-home.component.scss'],
})
export class StoryHomeComponent {
  protected readonly themeId = inject(ThemeService).activeId;
  protected readonly progress = inject(StoryProgress);
  protected readonly playableCount = PLAYABLE_COUNT;
  protected readonly lessonCount = LESSON_COUNT;
  protected readonly how = HOW;

  private readonly sceneHost = viewChild.required<ElementRef<HTMLElement>>('scene');

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const scene = createScene(this.sceneHost().nativeElement, calm);
      scene.frame(STAGE_INSETS);
      destroyRef.onDestroy(() => scene.destroy());
    });
  }
}
