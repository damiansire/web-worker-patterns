import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ScriptedScene } from '../story.levels';
import { Star } from '../story.stars';
import { LevelFace } from './level-face.component';
import { LevelStar } from './level-star.component';
import { partsOf } from './level.parts';

/** The three stars of the level and how each one is won, and what each thing on the screen is. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-level-help',
  imports: [LevelFace, LevelStar],
  template: `
    <h3>Las estrellas</h3>
    <ul [attr.aria-label]="'Estrellas del nivel'">
      @for (star of stars(); track star.id) {
        <li>
          <default-level-star [on]="star.earned" />
          <p>
            <b>{{ star.name }}</b>
            {{ star.earned ? 'Ya la tenés.' : star.text }}
          </p>
        </li>
      }
    </ul>
    <h3>Qué es cada cosa</h3>
    <ul>
      @for (part of parts(); track part.id) {
        <li>
          @if (part.id === 'main' || part.id === 'worker' || part.id === 'compositor') {
            <default-level-face [who]="part.id" />
          } @else {
            <i [attr.data-part]="part.id" aria-hidden="true"></i>
          }
          <p>
            <b>{{ part.name }}</b>
            {{ part.what }}
          </p>
        </li>
      }
    </ul>
  `,
  styles: [
    `
      :host {
        display: grid;
        gap: 0.8em;
        font-size: var(--fs-body);
      }
      h3 {
        font-size: 1.05em;
        font-weight: 800;
      }
      ul {
        display: grid;
        gap: 0.85em;
        margin: 0 0 0.6em;
        padding: 0;
        list-style: none;
      }
      li {
        display: flex;
        align-items: center;
        gap: 0.8em;
        line-height: 1.35;
      }
      default-level-star {
        width: 1.7em;
        margin-inline: 0.15em;
      }
      p b {
        display: block;
        font-weight: 800;
      }
      /* Each thing, as it looks on the screen. */
      i {
        flex: none;
        width: 2em;
        height: 1.5em;
        border: 2px solid var(--ink);
        border-radius: 0.3em;
      }
      i[data-part='box'] {
        background: linear-gradient(var(--pp-ink-2) 62%, #f3c24f 62% 78%, var(--pp-ink-2) 78%);
      }
      i[data-part='page'] {
        background: linear-gradient(var(--pp-sand) 32%, var(--ink) 32% 42%, #fff 42%);
      }
      i[data-part='ring'] {
        width: 1.7em;
        height: 1.7em;
        margin-inline: 0.15em;
        border-radius: 50%;
        background:
          radial-gradient(var(--pp-sand) 0 0.26em, var(--ink) 0.27em 0.36em, transparent 0.37em),
          conic-gradient(#fff 0 35%, #6cc3ba 35%);
      }
      i[data-part='tray'] {
        border-radius: 0.2em 0.2em 0.5em 0.5em;
        background: linear-gradient(#fff 45%, var(--ink) 45% 55%, var(--pp-peach) 55%);
      }
      i[data-part='line'] {
        border-block: 0;
        border-inline: 0;
        border-radius: 0;
        background:
          linear-gradient(var(--ink) 60%, transparent 0) 58% 0 / 3px 0.4em repeat-y,
          linear-gradient(var(--thread-main) 0 0) 0 50% / 46% 0.5em no-repeat;
      }
      i[data-part='bars'] {
        background: linear-gradient(#cfe4f5 42%, var(--ink) 42% 52%, var(--pp-violet-2) 52%);
      }
    `,
  ],
})
export class LevelHelp {
  readonly scene = input.required<ScriptedScene>();
  readonly stars = input.required<readonly Star[]>();
  protected readonly parts = computed(() =>
    partsOf(
      this.scene(),
      this.stars()
        .filter((star) => star.earned)
        .map((star) => star.id),
    ),
  );
}
