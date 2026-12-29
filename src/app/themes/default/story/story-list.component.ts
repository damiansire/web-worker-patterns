import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ThemeService } from '../../../theming/theme.service';
import { StoryProgress } from './story-progress.service';
import { BUILD_ID, ONE_MORE_ID } from './story.next-step';
import { PICTURES } from './story.pictures';

/** The five-pointed star, in a box from -12 to 12. */
const STAR =
  'M0 -10.5L3.1 -3.6L10.6 -2.9L4.9 2.1L6.6 9.5L0 5.6L-6.6 9.5L-4.9 2.1L-10.6 -2.9L-3.1 -3.6Z';

/** What comes after the levels, for whoever wants more. */
const EXTRAS = [
  { id: ONE_MORE_ID, title: 'Una cosa más…' },
  { id: BUILD_ID, title: 'Armalo vos' },
] as const;

/**
 * Everything there is to play, in its suggested order: each level and lesson with its
 * drawing, how long it takes and one single mark of how it is going (done, half done, or
 * "it's your turn for this one"). It is the menu, and on a phone also the bottom of the home.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-story-list',
  imports: [RouterLink],
  template: `
    @for (ch of progress.chapters(); track ch.key) {
      <section class="ls-group" [attr.data-chapter]="ch.key" [attr.aria-label]="ch.title">
        <h2 class="ls-head">
          {{ ch.title }}
          @if (ch.key === 'play') {
            <span
              class="ls-time"
              [attr.aria-label]="progress.stars() + ' de ' + progress.maxStars + ' estrellas'"
              >★ {{ progress.stars() }}/{{ progress.maxStars }}</span
            >
          }
        </h2>
        <p class="ls-note">{{ ch.note }}</p>
        <ol class="ls-items">
          @for (lv of ch.levels; track lv.id) {
            <li>
              <a
                class="ls-item"
                [routerLink]="['/t', themeId(), 'example', lv.id]"
                [attr.data-state]="lv.state"
                [class.is-next]="lv.isNext"
                [attr.aria-current]="lv.id === hereId() ? 'page' : null"
              >
                <svg class="ls-pic" viewBox="0 0 32 32" aria-hidden="true">
                  @for (piece of pictures[lv.id]; track $index) {
                    <path [attr.data-fill]="piece[0]" [attr.d]="piece[1]" />
                  }
                  @if (lv.state !== 'todo') {
                    <circle class="ls-mark" cx="26" cy="26" r="6.2" />
                    <path
                      class="ls-mark-ink"
                      [attr.d]="
                        lv.state === 'done'
                          ? 'M23 26.2L25.2 28.4L29.2 23.8'
                          : 'M26 19.8A6.2 6.2 0 0 0 26 32.2Z'
                      "
                    />
                  }
                </svg>
                <span class="ls-name">
                  {{ lv.title }}
                  @if (lv.state === 'half') {
                    <small>A medias</small>
                  } @else if (lv.missing; as name) {
                    <small>Falta: {{ name }}</small>
                  } @else if (lv.isNext && lv.id !== hereId()) {
                    <small>Te toca esta</small>
                  } @else if (lv.aside) {
                    <small>{{ lv.aside }}</small>
                  }
                  @if (lv.state === 'done') {
                    <span class="ls-sr">, hecha</span>
                  }
                </span>
                @if (lv.isNext && lv.id !== hereId()) {
                  <span class="ls-play" aria-hidden="true">Jugar</span>
                } @else if (lv.stars) {
                  <svg
                    class="ls-stars"
                    viewBox="0 0 78 24"
                    role="img"
                    [attr.aria-label]="lv.stars + ' de 3 estrellas'"
                  >
                    @for (n of three; track n) {
                      <path
                        [attr.d]="star"
                        [attr.transform]="'translate(' + (n * 27 + 12) + ' 12)'"
                        [class.is-won]="n < lv.stars"
                      />
                    }
                  </svg>
                } @else if (lv.best; as best) {
                  <span
                    class="ls-time"
                    [attr.aria-label]="'Tu mejor vuelta: ' + best.well + ' de 6'"
                    >{{ best.well }} de 6</span
                  >
                } @else if (lv.state !== 'done') {
                  <span class="ls-time">{{ lv.minutes }} min</span>
                }
              </a>
            </li>
          }
          @if (ch.key === 'play') {
            @for (extra of extras; track extra.id) {
              <li>
                <a
                  class="ls-item"
                  [routerLink]="['/t', themeId(), 'example', extra.id]"
                  [attr.aria-current]="extra.id === hereId() ? 'page' : null"
                >
                  <svg class="ls-pic" viewBox="0 0 32 32" aria-hidden="true">
                    @for (piece of pictures[extra.id]; track $index) {
                      <path [attr.data-fill]="piece[0]" [attr.d]="piece[1]" />
                    }
                  </svg>
                  <span class="ls-name">{{ extra.title }}</span>
                </a>
              </li>
            }
          }
        </ol>
      </section>
    }
  `,
  styleUrl: './story-list.component.scss',
})
export class StoryListComponent {
  /** The level or lesson on screen, if any. */
  readonly hereId = input<string | null>(null);

  protected readonly themeId = inject(ThemeService).activeId;
  protected readonly progress = inject(StoryProgress);
  protected readonly pictures = PICTURES;
  protected readonly star = STAR;
  protected readonly three = [0, 1, 2] as const;
  protected readonly extras = EXTRAS;
}
