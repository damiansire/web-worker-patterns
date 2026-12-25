import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ThemeService } from '../../../../theming/theme.service';
import { StoryProgress } from '../../story/story-progress.service';
import { LOST } from '../lesson-lines';
import { LessonStage } from '../lesson-stage.service';

/** An address with nothing behind it: main says so, and there is a way to go and play. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-lost-demo',
  host: { class: 'e-demo-body' },
  imports: [RouterLink],
  template: `
    <a class="pp-btn pp-btn--pop" [routerLink]="path()">
      Jugar <span aria-hidden="true">→</span>
    </a>
  `,
})
export class LostDemo {
  private readonly themeId = inject(ThemeService).activeId;
  private readonly next = inject(StoryProgress).next;
  protected readonly path = computed(() => {
    const { id } = this.next();
    return ['/t', this.themeId(), ...(id ? ['example', id] : [])];
  });

  constructor() {
    inject(LessonStage).play({ line: () => LOST, done: () => false, workers: () => [] });
  }
}
