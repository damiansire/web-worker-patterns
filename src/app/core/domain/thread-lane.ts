/**
 * What each thread did, as neutral data: between whoever produces it and whoever draws it (the
 * contract of the UI, and the ThreadVisualizer of each theme). It is in the domain and not in a
 * service, so that the domain does not depend on whoever produces it. Today nobody does.
 */

export type ThreadState = 'main' | 'worker' | 'blocked' | 'idle';

export interface ThreadSegment {
  startMs: number;
  endMs: number;
  state: ThreadState;
}

export interface ThreadLane {
  id: string; // 'main' | 'timer' | 'worker' | ...
  label: string;
  segments: ThreadSegment[];
}
