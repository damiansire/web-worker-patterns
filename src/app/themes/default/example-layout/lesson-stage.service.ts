import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Picture } from '../../../core/domain/workers/photo.pictures';
import { ExampleLayoutController } from '../../../core/presentation/example-layout.controller';
import { StoryProgress } from '../story/story-progress.service';
import { Line } from './lesson-lines';
import { Paper } from './lesson-papers.component';

/** How a worker of the lesson is right now. `gone`: there is only the place where it was. */
export interface WorkerLook {
  mood: 'idle' | 'busy' | 'waiting' | 'spent' | 'painting' | 'glad' | 'hurt' | 'lost' | 'gone';
  /** It is a painter: it holds a brush with the color of its helmet. */
  brush?: boolean;
  /** Which one it is, when there are several: a number on its badge and a color on its helmet. */
  n?: number;
  /** What it is looking for, written on the box it holds while it works. */
  search?: string;
  /** The carton it holds while it works: closed, or open with what it had inside. */
  holds?: 'box' | 'heavy' | 'light' | 'endless';
  /** What was sent to it and it did not start yet. Empty: nothing yet, but its place is there. */
  pile?: readonly Paper[];
}

/** What a demo tells the page about itself. Every function is read as a signal. */
export interface LessonScript {
  /** What somebody on the edge is saying. */
  line: () => Line;
  /** The mission was done: it marks itself, nobody has to press "done". */
  done: () => boolean;
  /** Another mission, where the one of the lesson cannot be done. */
  mission?: () => string | null;
  /**
   * Main is about to work for real and the page will not answer until it finishes. It has to
   * be true one painted frame BEFORE (`afterNextPaint`): later nobody can draw it.
   */
  stuck?: () => boolean;
  /** The photo that whoever works on one has in its box. */
  photo?: Picture;
  /** What main works on while he is stuck, if it is not a photo. */
  hands?: 'heap';
  workers?: () => readonly WorkerLook[];
  /** What main keeps to send later. Empty: nothing yet, but its hands are ready. */
  keeps?: () => readonly Paper[] | null;
  /** At some point it is a whole team: small from the start, so nobody moves when they arrive. */
  crowd?: boolean;
  /** What to do when a worker is touched, by its number. The demo has a button that does it too. */
  touch?: () => ((n: number) => void) | null;
}

/** Something that crosses from one to the other: a letter that says `text`, or an open carton. */
export type Flight = { from: 'main' | 'worker' } & (
  { text: string } | { carton: 'heavy' | 'broken' | 'endless' }
);

/** What only the cast can do: it is the one that has the drawings. */
export interface Moves {
  fly: (flight: Flight) => Promise<void>;
  swap: (change: () => void) => Promise<void>;
}

const ONE_WORKER: readonly WorkerLook[] = [{ mood: 'idle' }];

/**
 * Where a demo and the page of the lesson meet. The demo says what is going on (`play`); the
 * page draws it: the characters on the edge, the ice, the mission that marks itself and the
 * way out. So a demo is only its toy, and every lesson looks the same around it.
 */
@Injectable()
export class LessonStage {
  private readonly ctl = inject(ExampleLayoutController);
  private readonly progress = inject(StoryProgress);
  private readonly script = signal<LessonScript | null>(null);

  readonly id = computed(() => this.ctl.example()?.id ?? '');
  /** Now or another day: once done, the way out is open. */
  readonly missionDone = computed(() => this.progress.isLessonDone(this.id()));
  /** In this visit: main is glad. */
  readonly accomplished = computed(() => this.script()?.done() ?? false);
  readonly next = computed(() => this.progress.nextStep(this.id()));

  readonly mission = computed(() => this.script()?.mission?.() ?? null);
  readonly line = computed(() => this.script()?.line() ?? null);
  readonly stuck = computed(() => this.script()?.stuck?.() ?? false);
  readonly photo = computed(() => this.script()?.photo ?? null);
  readonly hands = computed(() => this.script()?.hands ?? null);
  readonly workers = computed(() => this.script()?.workers?.() ?? ONE_WORKER);
  readonly crowded = computed(() => this.script()?.crowd ?? false);
  readonly keeps = computed(() => this.script()?.keeps?.() ?? null);
  readonly touch = computed(() => this.script()?.touch?.() ?? null);

  /** While something is in the air nobody talks: the eyes follow one thing at a time. */
  readonly flying = signal(false);
  private moves?: Moves;

  /** A demo calls it while it is created; it ends with the demo. */
  play(script: LessonScript): void {
    const id = untracked(this.id);
    this.script.set(script);
    effect(() => {
      if (script.done()) untracked(() => this.progress.completeLesson(id));
    });
    inject(DestroyRef).onDestroy(() =>
      // The next demo may have arrived before this one left.
      this.script.update((current) => (current === script ? null : current)),
    );
  }

  useMoves(moves: Moves): void {
    this.moves = moves;
  }

  /** Sends something across the edge. Resolves when it gets there. */
  async fly(flight: Flight): Promise<void> {
    if (!this.moves) return;
    this.flying.set(true);
    await this.moves.fly(flight);
    this.flying.set(false);
  }

  /** The worker on the edge leaves and another one comes. `change`: when there is nobody there. */
  async swap(change: () => void): Promise<void> {
    if (!this.moves) return change();
    this.flying.set(true);
    await this.moves.swap(change);
    this.flying.set(false);
  }
}
