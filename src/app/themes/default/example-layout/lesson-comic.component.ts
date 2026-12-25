import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { heapOf } from '../story/story.heap';
import { LessonCarton } from './lesson-carton.directive';
import { hatOf, LessonActor } from './lesson-cast.component';
import { beginningOf, Vignette } from './lesson-comics';

const PIECES = heapOf(46, 46, 42, 0.95);

/**
 * What happens in the lesson, drawn: a few still pictures, one under the other, each with what
 * main says about it and its line of code. Touching the line finds it in the whole file, below.
 * The characters are the ones on the edge of the demo (`LessonCast`, where their styles are).
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  selector: 'default-lesson-comic',
  imports: [LessonActor, LessonCarton, NgTemplateOutlet],
  template: `
    <ng-template #thing let-what>
      @switch (what) {
        @case ('letter') {
          <svg class="cm-letter" viewBox="0 0 60 44">
            <path d="M3 3H57V41H3ZM4 5L30 25L56 5" />
          </svg>
        }
        @case ('photo') {
          <svg class="cm-photo" viewBox="0 0 48 56">
            <path d="M2 2H46V54H2Z" />
            <path class="cm-sky" d="M7 7H41V41H7Z" />
            <path class="cm-peach" d="M13 41C10 25 17 20 24 20S38 25 35 41Z" />
            <path class="cm-gold" d="M16 21L15 11L20 15L24 9L28 15L33 11L32 21Z" />
          </svg>
        }
        @case ('canvas') {
          <svg class="cm-canvas" viewBox="0 0 64 64">
            <path d="M16 44L8 62M48 44L56 62M32 44V60" />
            <path class="cm-white" d="M4 4H60V44H4Z" />
            <path class="cm-violet" d="M12 34Q20 10 30 24T52 14" />
          </svg>
        }
        @case ('wall') {
          <svg class="cm-wall" viewBox="0 0 66 50">
            <path class="cm-white" d="M2 2H64V48H2Z" />
            <path class="cm-pink" d="M2 2H24V17.3H2ZM13 17.3H35V32.6H13Z" />
            <path class="cm-gold" d="M24 2H46V17.3H24ZM35 17.3H57V32.6H35Z" />
            <path
              d="M2 17.3H64M2 32.6H64M46 2V17.3M13 17.3V32.6M57 17.3V32.6M24 32.6V48M46 32.6V48"
            />
          </svg>
        }
        @case ('clock') {
          <svg class="cm-clock" viewBox="0 0 64 64">
            <circle class="cm-white" cx="32" cy="32" r="29" />
            <path class="cm-pie" d="M32 32V6A26 26 0 1 1 9.5 45Z" />
            <path d="M32 6V11M58 32H53M32 58V53M6 32H11" />
            <path class="cm-hand" d="M32 32L14 42" />
          </svg>
        }
        @case ('pieces') {
          <svg class="cm-pieces" viewBox="-60 -58 120 66">
            @for (piece of PIECES; track $index) {
              <path [attr.d]="piece.shape" [attr.fill]="piece.color" [attr.transform]="piece.at" />
            }
          </svg>
        }
        @case ('cartons') {
          @for (box of [1, 2, 3]; track box) {
            <svg eCarton class="cm-box is-small"></svg>
          }
        }
        @default {
          <svg eCarton class="cm-box" [open]="what === 'heavy'" [heavy]="what === 'heavy'"></svg>
        }
      }
    </ng-template>

    <ol>
      @for (moment of comic(); track moment.line) {
        @let draw = moment.draw;
        <li>
          <div
            class="jh cm-draw"
            aria-hidden="true"
            [class.is-arriving]="draw.arriving"
            [class.is-crowded]="(draw.workers?.length ?? 0) > 1"
          >
            @if (draw.tabs) {
              <svg class="cm-tabs" viewBox="0 0 84 84">
                <path class="cm-white" d="M26 3H81V50H26Z" />
                <path class="cm-sand" d="M26 3H81V14H26Z" />
                <path class="cm-white" d="M3 30H60V81H3Z" />
                <path class="cm-sand" d="M3 30H60V42H3Z" />
                <path d="M10 36H12M18 36H20M33 9H35M41 9H43" />
              </svg>
            }
            @if (draw.main) {
              <svg
                eActor="main"
                class="e-actor e-main"
                viewBox="-132 -254 264 302"
                [attr.data-mood]="draw.main === 'copying' ? 'busy' : draw.main"
                [attr.data-holds]="draw.main === 'copying' ? 'heap' : null"
              ></svg>
            }
            @if (draw.has; as what) {
              <span class="cm-has">
                <ng-container
                  [ngTemplateOutlet]="thing"
                  [ngTemplateOutletContext]="{ $implicit: what }"
                />
              </span>
            }
            @if (draw.stands; as what) {
              <span class="cm-stands">
                <ng-container
                  [ngTemplateOutlet]="thing"
                  [ngTemplateOutletContext]="{ $implicit: what }"
                />
              </span>
            }
            @if (draw.flies; as it) {
              <span class="cm-flies" [attr.data-to]="it.to">
                <svg class="cm-way" viewBox="0 0 80 24">
                  <path d="M4 20Q36 -8 70 14" />
                  <path class="cm-head" d="M60 15.5L71.5 15.5L70 4" />
                </svg>
                <ng-container
                  [ngTemplateOutlet]="thing"
                  [ngTemplateOutletContext]="{ $implicit: it.what }"
                />
              </span>
            }
            @for (w of draw.workers; track $index) {
              <svg
                eActor="worker"
                class="e-actor e-worker"
                viewBox="-84 -192 168 200"
                [badge]="w.n ? '' + w.n : null"
                [search]="w.search ?? null"
                [attr.data-mood]="w.mood"
                [attr.data-hat]="hatOf(w.n)"
                [class.has-brush]="w.brush"
                [attr.data-holds]="w.holds"
              ></svg>
            }
          </div>
          <div class="cm-text">
            <p>
              <b>{{ $index + 1 }}</b> {{ moment.says }}
            </p>
            <button type="button" (click)="find.emit(beginningOf(moment.line))">
              <span class="e-sr">Buscar en el código:</span>
              <code>{{ cuttable(moment.line) }}</code>
              @if (moment.waits) {
                <small>espera la respuesta</small>
              }
              <span class="cm-down" aria-hidden="true">↓</span>
            </button>
          </div>
        </li>
      }
    </ol>
  `,
  styleUrl: './lesson-comic.component.scss',
})
export class LessonComic {
  readonly comic = input.required<readonly Vignette[]>();
  /** Some code to look for in the file. */
  readonly find = output<string>();

  protected readonly PIECES = PIECES;
  protected readonly hatOf = hatOf;
  protected readonly beginningOf = beginningOf;
  /** Where it doesn't fit it goes on below: after a parenthesis or a comma, or before a dot. */
  protected readonly cuttable = (line: string) =>
    line.replace(/[([,] ?(?!\))|(?=\.[a-z])/gi, '$&\u{200b}');
}
