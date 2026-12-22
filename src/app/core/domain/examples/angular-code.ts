import { InAngular } from './code-flavor';
import { ECHO_ANGULAR } from './snippets/echo.angular';
import { PRIMES_ANGULAR } from './snippets/primes.angular';
import { RISKY_ANGULAR } from './snippets/risky.angular';
import { LIFECYCLE_ANGULAR } from './snippets/lifecycle.angular';
import { TRANSFER_ANGULAR } from './snippets/transfer.angular';
import { SHARED_WORKER_ANGULAR } from './snippets/shared-worker.angular';
import { WORKER_LIMITS_ANGULAR } from './snippets/worker-limits.angular';
import { WORKER_POOL_ANGULAR } from './snippets/worker-pool.angular';
import { BACKPRESSURE_ANGULAR } from './snippets/backpressure.angular';
import { SHARED_MEMORY_ANGULAR } from './snippets/shared-memory.angular';
import { DEGRADATION_ANGULAR } from './snippets/degradation.angular';
import { OFFSCREEN_CANVAS_ANGULAR } from './snippets/offscreen-canvas.angular';
import { CLONE_COST_ANGULAR } from './snippets/clone-cost.angular';

/**
 * How the code of each lesson reads in Angular: by example id, then by the same file names
 * as its `snippets`. Apart from the registry on purpose: the registry loads with the first
 * screen, and this is only needed once a lesson is open.
 */
export const ANGULAR_CODE: Readonly<Record<string, Readonly<Record<string, InAngular>>>> = {
  '03-basic-communication': ECHO_ANGULAR,
  '04-offloading-computation': PRIMES_ANGULAR,
  '05-error-handling': RISKY_ANGULAR,
  '06-lifecycle-termination': LIFECYCLE_ANGULAR,
  '07-transferable-objects': TRANSFER_ANGULAR,
  '08-shared-worker': SHARED_WORKER_ANGULAR,
  '09-worker-limits': WORKER_LIMITS_ANGULAR,
  '10-worker-pool': WORKER_POOL_ANGULAR,
  '11-backpressure-scheduling': BACKPRESSURE_ANGULAR,
  '12-shared-array-buffer': SHARED_MEMORY_ANGULAR,
  '13-graceful-degradation': DEGRADATION_ANGULAR,
  '14-offscreen-canvas': OFFSCREEN_CANVAS_ANGULAR,
  '15-clone-cost': CLONE_COST_ANGULAR,
};
