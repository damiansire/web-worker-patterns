import { afterNextRender, DestroyRef, ElementRef, inject, Signal, signal } from '@angular/core';

/** What is being played, as far as waiting goes. */
interface Waits {
  readonly paused: Signal<boolean>;
  pause(): void;
  /** With `again`, the line that was being read gets all its time back. */
  resume(again?: boolean): void;
}

/**
 * With the list of levels over the screen, what is played on it waits, and goes on from there once
 * the list is closed. The shell leaves its `main` inert meanwhile, and that is how it is known.
 * What was already on pause stays like that. It tells whether this is what stopped it.
 */
export function waitsUnderList(play: Signal<Waits | null>): Signal<boolean> {
  const held = signal(false);
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const destroyRef = inject(DestroyRef);
  afterNextRender(() => {
    const main = host.closest('main');
    if (!main) return;
    const watch = new MutationObserver(() => {
      const now = play();
      const covered = main.hasAttribute('inert');
      if (covered && now && !now.paused()) {
        held.set(true);
        now.pause();
      } else if (!covered && held()) {
        held.set(false);
        now?.resume(true);
      }
    });
    watch.observe(main, { attributeFilter: ['inert'] });
    destroyRef.onDestroy(() => watch.disconnect());
  });
  return held.asReadonly();
}
