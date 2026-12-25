/**
 * The little of `node:worker_threads` that the specs use.
 *
 * The repo does not bring `@types/node` (`src/` does not need it: the real workers are the
 * `Worker` of the DOM). Some specs do need real threads of the system, to test real concurrency
 * and not a mock, and jsdom does not have `Worker`. The whole `@types/node` would be a new
 * dependency for a handful of types.
 */
declare module 'node:worker_threads' {
  export class Worker {
    constructor(script: string, options?: { eval?: boolean; workerData?: unknown });
    postMessage(value: unknown): void;
    on(event: 'message', listener: (value: unknown) => void): this;
    on(event: 'error', listener: (error: Error) => void): this;
    terminate(): Promise<number>;
  }
}
