import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  inject,
  Injector,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Picture } from '../../../core/domain/workers/photo.pictures';
import { NewSheet, Run } from '../../../core/services/photo-demo.service';
import { Photo } from '../story/photo/photo.component';
import { LessonStrip } from './lesson-strip.component';

/**
 * An old photo to be fixed, and what the page did while somebody was at it (lessons 04 and 13).
 * What goes in it says whose it is.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-lesson-photo',
  imports: [LessonStrip, Photo],
  template: `
    <div class="p-frame">
      <!-- One or the other: what was painted or lent is never as it came again. -->
      @if (goes() % 2) {
        <default-photo [picture]="picture()" [style.width.%]="size()" />
      } @else {
        <default-photo [picture]="picture()" [style.width.%]="size()" />
      }
    </div>
    <div class="p-who">
      <div class="p-name"><ng-content /></div>
      <default-lesson-strip [run]="run()" />
    </div>
  `,
  styles: `
    @use './small' as *;

    :host {
      display: grid;
      grid-template-columns: minmax(52%, 1fr) minmax(0, 17em);
      gap: 1em;
      align-items: center;
      min-width: 0;
    }
    .p-frame {
      display: grid;
      place-items: center;
      aspect-ratio: 8 / 5;
      border: max(2px, 0.14em) solid var(--p-line, var(--ink));
      border-radius: 0.35em;
      overflow: hidden;
      background: #fff;
    }
    .p-who {
      display: grid;
      gap: 0.8em;
      min-width: 0;
    }
    .p-name {
      display: grid;
    }
    /* One over the other: with a bit less photo, the button needs one line less. */
    @container e-demo (max-width: 640px) {
      :host {
        --e-pad: 0.5em;
        grid-template-columns: minmax(47%, 1fr) minmax(0, 17em);
      }
    }
    @include standing {
      :host {
        grid-template-columns: 43% minmax(0, 1fr);
        gap: 10px;
      }
      .p-who {
        gap: 5px;
      }
    }
    /* Whose it is goes over the photo. */
    @include photos-low {
      :host {
        --e-pad: 0.3em;
        grid-template-columns: 58% minmax(0, 1fr);
        gap: 5px 8px;
      }
      .p-who {
        display: contents;
      }
      .p-name {
        order: -1;
        grid-column: 1 / -1;
      }
    }
  `,
})
export class LessonPhoto {
  readonly picture = input.required<Picture>();
  readonly run = input.required<Run | null>();
  /** How much of its frame it takes, in %. */
  readonly size = input(100);

  private readonly injector = inject(Injector);
  private readonly photo = viewChild.required(Photo);
  protected readonly goes = signal(0);

  /** Another photo, as it came: for a new go, or because it is of another size. */
  readonly anew: NewSheet = () => {
    this.goes.update((goes) => goes + 1);
    return new Promise((ready) => {
      afterNextRender(() => ready(this.photo()), { injector: this.injector });
    });
  };
}
