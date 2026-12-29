/**
 * The least that is asked of a Worker, wherever it comes from: the one of the DOM,
 * a mock in a test, or anything that speaks the same protocol. This is its only
 * definition: the app of this repo re-exports it from
 * `core/domain/workers/worker-like.ts`.
 */
export interface WorkerLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  terminate(): void;
  onmessage: ((event: MessageEvent) => void) | null;
  // `any` a proposito: con `unknown`, strictFunctionTypes compara el parametro
  // de forma contravariante y el `onerror` del Worker del DOM (que recibe un
  // `ErrorEvent`) deja de ser asignable. Con `any` un `Worker` es un
  // `WorkerLike` sin cast, y los mocks siguen pudiendo recibir `unknown`.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onerror: ((event: any) => void) | null;
  onmessageerror?: ((event: MessageEvent) => void) | null;
}
