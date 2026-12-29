/**
 * Modelo neutral de un ejemplo de Web Workers (ARQUITECTURA §3.1).
 *
 * Un ejemplo NO es un componente: es metadata + referencia al worker real.
 * Cada theme decide cómo renderizarlo a partir de estos datos. Esta capa no
 * conoce los themes ni importa nada de UI.
 */

export type Category =
  'understanding' | 'communication' | 'management' | 'optimization' | 'advanced';

/**
 * The interactive demo of an example: it says what each theme draws. Every example teaches
 * something different, so they do not share one.
 *   - thread-block:     example 01, played as a level: no layout draws it
 *   - message-exchange: a message goes to the worker and its answer comes back (03)
 *   - offload:          the same heavy job on main, that freezes the page, or on a worker (04)
 *   - error-handling:   a worker that fails, or that says nothing: what main gets to know (05)
 *   - lifecycle:        a worker starts a long job and it is ended in the middle (06)
 *   - transferable:     an ArrayBuffer that is copied, or handed over with no copy (07)
 *   - shared-worker:    one SharedWorker for several tabs: a single number for all (08)
 *   - worker-limits:    more and more workers at once: past the cores, they do not end sooner (09)
 *   - worker-pool:      a fixed team that takes the jobs from a line, or gets them beforehand (10)
 *   - search:           a search for each letter: all of them wait in line, or only the last one (11)
 *   - shared-memory:    two workers paint the same wall, with turns or without (12)
 *   - degradation:      the same photo on a worker, or on main if there is none (13)
 *   - offscreen-canvas: a worker draws on a canvas on its own, even with main blocked (14)
 *   - clone-cost:       how long copying a box keeps main busy, by weight and by pieces (15)
 *   - compositor-jank:  example 16, played as a level: no layout draws it
 */
export type DemoKind =
  | 'thread-block'
  | 'message-exchange'
  | 'offload'
  | 'error-handling'
  | 'lifecycle'
  | 'transferable'
  | 'shared-worker'
  | 'worker-limits'
  | 'worker-pool'
  | 'search'
  | 'shared-memory'
  | 'degradation'
  | 'offscreen-canvas'
  | 'clone-cost'
  | 'compositor-jank';

export interface WorkerExample {
  /** Slug estable, ej. '01-setinterval-counter'. */
  id: string;
  /** Orden de presentación (1..N). */
  order: number;
  category: Category;
  /** Clave de traducción del título/descripción (Transloco). */
  i18nKey: string;
  /** Qué demo educativa muestra (si tiene worker). */
  demo?: DemoKind;
  /** El worker real, si el ejemplo usa uno. Lo levanta el servicio de su demo. */
  workerFactory?: () => Worker;
  /** The SharedWorker, if it uses one (example 08): called each time the tab connects to it. */
  sharedWorkerFactory?: () => SharedWorker;
  /** The code by file name, in JavaScript with no framework. */
  snippets: Record<string, string>;
}
