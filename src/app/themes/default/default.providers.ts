import { Provider } from '@angular/core';
import { THREAD_VISUALIZER } from '../../ui-contracts/thread-visualizer.contract';
import { DefaultThreadVisualizer } from './primitives/default-thread-visualizer.component';

/** The ThreadVisualizer of this theme, for its contract (§5). Nobody imports these providers today. */
export const DEFAULT_PROVIDERS: Provider[] = [
  { provide: THREAD_VISUALIZER, useValue: DefaultThreadVisualizer },
];
