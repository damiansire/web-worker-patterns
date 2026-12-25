import {
  afterNextRender,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Signal,
  signal,
  untracked,
} from '@angular/core';

/** What is being played, as far as waiting goes. */
interface Waits {
  readonly paused: Signal<boolean>;
  pause(): void;
  /** With `again`, the line that was being read gets all its time back. */
  resume(again?: boolean): void;
}

/**
 * What is played waits while nobody can see it, and then goes on from there. What was already on
 * pause stays like that. It tells whether this is what stopped it.
 */
export function waitsUnseen(play: Signal<Waits | null>, unseen: Signal<boolean>): Signal<boolean> {
  const held = signal(false);
  effect(() => {
    const now = unseen();
    untracked(() => {
      if (now && play()?.paused() === false) {
        held.set(true);
        play()?.pause();
      } else if (!now && held()) {
        held.set(false);
        play()?.resume(true);
      }
    });
  });
  return held.asReadonly();
}

/** The list of levels is over this screen: the shell leaves its `main` inert meanwhile. */
export function underList(): Signal<boolean> {
  const covered = signal(false);
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const destroyRef = inject(DestroyRef);
  afterNextRender(() => {
    const main = host.closest('main');
    if (!main) return;
    const watch = new MutationObserver(() => covered.set(main.hasAttribute('inert')));
    watch.observe(main, { attributeFilter: ['inert'] });
    destroyRef.onDestroy(() => watch.disconnect());
  });
  return covered.asReadonly();
}
