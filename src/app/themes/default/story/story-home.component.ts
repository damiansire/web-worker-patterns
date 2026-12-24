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
import { StoryListComponent } from './story-list.component';
import { StoryProgress } from './story-progress.service';

/** What the stage's frame covers of the scene (px): main's invitation goes at the bottom. */
const STAGE_INSETS = { top: 10, bottom: 44 } as const;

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
  imports: [RouterLink, StoryListComponent],
  template: `
    <article class="hm">
      <div class="hm-sheet">
        <div class="hm-top">
          <header class="hm-head">
            <p class="hm-crumb">Un curso que se juega</p>
            <h1 class="hm-title">La historia de main</h1>
            <p class="hm-sub">Ayudá a main a no congelarse.</p>
            <p class="hm-pitch">
              Main es el hilo principal de tu página: atiende los clics, el scroll y las
              animaciones, de a una cosa por vez. Con un trabajo largo, la página se congela.
            </p>
            <p class="hm-pitch">
              Un worker es otro hilo: hace ese trabajo aparte y main queda libre.
            </p>
            <a
              class="pp-btn pp-btn--pop hm-play"
              [routerLink]="['/t', themeId(), 'example', progress.next().id]"
            >
              <span>{{ progress.started() ? progress.next().label : 'Jugar' }}</span>
              <span aria-hidden="true">→</span>
            </a>
          </header>

          <section class="pp-card hm-stage" aria-label="main, el hilo principal">
            <div class="jh hm-scene">
              <div class="jh-stage">
                <div #scene class="jh-scene" aria-hidden="true"></div>
              </div>
            </div>
            <p class="hm-hint"><b>main:</b> ¡Hola! Tocame o arrastrame.</p>
          </section>
        </div>

        <ol class="hm-how" aria-label="Cómo se juega">
          @for (step of how; track step.title) {
            <li>
              <span class="hm-how-n" aria-hidden="true">{{ $index + 1 }}</span>
              <p>
                <b>{{ step.title }}</b> {{ step.text }}
              </p>
            </li>
          }
        </ol>

        <default-story-list class="hm-list" />
      </div>
    </article>
  `,
  styleUrls: ['./scene/scene.scss', './story-home.component.scss'],
})
export class StoryHomeComponent {
  protected readonly themeId = inject(ThemeService).activeId;
  protected readonly progress = inject(StoryProgress);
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
