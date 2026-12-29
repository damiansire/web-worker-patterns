import { NgComponentOutlet } from '@angular/common';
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
import { StoryProgress } from './story-progress.service';
import { findLevel, SIX_ID } from './story.levels';
import { BUILD_ID, ONE_MORE_ID } from './story.next-step';
import { bring, Example, screenOf } from './story.screens';

/**
 * The theme's `example/:id` route: a level with a scene is played on its own screen (the
 * ones that are played some other way have their own), and so is what comes after the last one; the
 * others, or an unknown id, open as a lesson to read and try. The route brings the screen that it is
 * (`story.screens.ts`), and the one before stays until then.
 *
 * The route is reused when going from one level to another, so the `@for` tracked by id rebuilds the
 * whole screen on each change. The lessons are all the same screen, that knows where it is.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-story-level',
  imports: [NgComponentOutlet],
  template: `
    @for (at of here(); track at.key) {
      <ng-container *ngComponentOutlet="at.screen; inputs: at.inputs" />
    }
  `,
})
export class StoryLevelComponent {
  private readonly example = toSignal(
    inject(ActivatedRoute).data.pipe(map((data) => data['example'] as Example)),
    { requireSync: true },
  );
  protected readonly here = computed(() => {
    const { id, screen } = this.example();
    const kind = screenOf(id);
    if (kind === 'stage') return [{ key: id, screen, inputs: { level: findLevel(id) } }];
    if (kind === 'finale') return [{ key: id, screen, inputs: { building: id === BUILD_ID } }];
    return [{ key: kind, screen, inputs: {} }];
  });

  constructor() {
    // Opening it is being there: that's where the home takes you back to.
    const progress = inject(StoryProgress);
    effect(() => {
      const { id } = this.example();
      untracked(() => progress.visit(id));
    });
    // And what comes next is on its way before it is asked for. On a level, not the lessons: they are
    // a lot to bring for somebody who may be about to stop.
    effect(() => {
      const { id } = this.example();
      const next = id === SIX_ID ? ONE_MORE_ID : progress.nextStep(id).id;
      const early = next && screenOf(next) === 'lesson' && screenOf(id) !== 'finale';
      if (!early) bring(next);
    });
  }
}
