import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { DefaultExampleLayoutComponent } from '../example-layout/default-example-layout.component';
import { StoryFinaleComponent } from './story-finale.component';
import { StoryIntroComponent } from './story-intro.component';
import { StoryProgress } from './story-progress.service';
import { StoryStageComponent } from './story-stage.component';
import { findLevel, Level } from './story.levels';
import { FINALE_ID } from './story.next-step';

/**
 * The theme's `example/:id` route: a level with a scene is played on its own screen (the
 * entry one, "Conocé a main", has its own, in steps), and so is the end; the others, or an
 * unknown id, open as a lesson to read and try. The route is reused when going from one level
 * to another, so the `@for` tracked by id rebuilds the whole screen on each change.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-story-level',
  imports: [
    StoryStageComponent,
    StoryIntroComponent,
    StoryFinaleComponent,
    DefaultExampleLayoutComponent,
  ],
  template: `
    @for (lv of playable(); track lv.id) {
      @if (lv.scene === 'intro') {
        <default-story-intro />
      } @else {
        <default-story-stage [level]="lv" />
      }
    } @empty {
      @if (id() === finaleId) {
        <default-story-finale />
      } @else {
        <default-example-layout />
      }
    }
  `,
})
export class StoryLevelComponent {
  protected readonly finaleId = FINALE_ID;
  protected readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id') ?? '')),
    { initialValue: '' },
  );
  protected readonly playable = computed<Level[]>(() => {
    const lv = findLevel(this.id());
    return lv?.scene ? [lv] : [];
  });

  constructor() {
    // Opening it is being there: that's where the home takes you back to.
    const progress = inject(StoryProgress);
    effect(() => {
      const id = this.id();
      untracked(() => progress.visit(id));
    });
  }
}
