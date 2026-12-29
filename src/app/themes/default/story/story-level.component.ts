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
import { findLevel } from './story.levels';
import { bring, Example, screenOf } from './story.screens';

/**
 * The theme's `example/:id` route: a level with a scene is played on its own screen (the
 * entry one, "Conocé a main", has its own, in steps), and so is the end; the others, or an
 * unknown id, open as a lesson to read and try. The route brings the screen that it is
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
    const played = kind === 'stage';
    return [{ key: played ? id : kind, screen, inputs: played ? { level: findLevel(id) } : {} }];
  });

  constructor() {
    // Opening it is being there: that's where the home takes you back to.
    const progress = inject(StoryProgress);
    effect(() => {
      const { id } = this.example();
      untracked(() => progress.visit(id));
    });
    // And what comes next is on its way before it is asked for. On a level, not the lessons: they
    // are next only until the last star is won, and then it is the end.
    effect(() => {
      const { id } = this.example();
      const next = progress.nextStep(id).id;
      const early = next && screenOf(next) === 'lesson' && screenOf(id) !== 'finale';
      if (!early) bring(next);
    });
  }
}
