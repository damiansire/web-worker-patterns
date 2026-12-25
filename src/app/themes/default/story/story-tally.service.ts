import { DestroyRef, inject, Injectable } from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { StoryProgress } from './story-progress.service';
import { BEAT_MS, isStory, stuckFor } from './story.tally';

/** What a touch on main lands on: his drawing in the scene, or anything that says it is him. */
const MAIN = '.jh-main-pose, [data-main]';
/** After arriving somewhere, how long the new screen may still be settling. */
const SETTLE_MS = 800;

/**
 * Counts, while someone plays, how many times they touched main and for how long they left the
 * page stuck. The end of the story says it back to them.
 */
@Injectable({ providedIn: 'root' })
export class StoryTally {
  private readonly progress = inject(StoryProgress);
  private readonly router = inject(Router);

  /** Starts counting, until whoever called is destroyed. */
  watch(destroyRef: DestroyRef): void {
    let last = performance.now();
    let touchedAt = -Infinity;
    let loadingUntil = last + SETTLE_MS;

    const counts = () => isStory(this.router.url);

    const onTouch = (event: Event) => {
      touchedAt = performance.now();
      const onMain = (event.target as Element | null)?.closest?.(MAIN);
      if (onMain && counts()) this.progress.countTouch();
    };
    const onKey = () => (touchedAt = performance.now());
    // Away from the tab, the browser slows the beat down: start over when it is back.
    const onVisibility = () => (last = performance.now());
    addEventListener('pointerdown', onTouch, true);
    addEventListener('keydown', onKey, true);
    document.addEventListener('visibilitychange', onVisibility);

    const travel = this.router.events.subscribe((event) => {
      if (event instanceof NavigationStart) loadingUntil = Infinity;
      if (event instanceof NavigationEnd) loadingUntil = performance.now() + SETTLE_MS;
    });
    const timer = setInterval(() => {
      const now = performance.now();
      const stuck = document.hidden ? 0 : stuckFor({ last, now, touchedAt, loadingUntil });
      if (stuck && counts()) this.progress.countFreeze(stuck);
      last = now;
    }, BEAT_MS);

    destroyRef.onDestroy(() => {
      clearInterval(timer);
      travel.unsubscribe();
      removeEventListener('pointerdown', onTouch, true);
      removeEventListener('keydown', onKey, true);
      document.removeEventListener('visibilitychange', onVisibility);
    });
  }
}
