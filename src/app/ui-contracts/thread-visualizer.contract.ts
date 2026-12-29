import { InjectionToken, InputSignal, Type } from '@angular/core';
import { ThreadLane } from '../core/domain/thread-lane';

/**
 * Contract of the ThreadVisualizer (ARQUITECTURA §5). Nothing mounts it today.
 *
 * It is built in another way in each theme (diagonal bars, hard cells), so CSS is not enough: each
 * one brings its own with the `THREAD_VISUALIZER` token, and a layout mounts it with
 * `ngComponentOutlet` and the neutral data of the domain. The data is one; the drawings, many.
 */
export abstract class ThreadVisualizerContract {
  abstract lanes: InputSignal<ThreadLane[]>;
  abstract elapsedMs: InputSignal<number>;
}

export const THREAD_VISUALIZER = new InjectionToken<Type<ThreadVisualizerContract>>(
  'THREAD_VISUALIZER',
);
