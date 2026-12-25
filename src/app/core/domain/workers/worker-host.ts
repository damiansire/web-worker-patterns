import { WorkerLike } from './worker-like';

/** Lo que hace falta de un ejemplo para abrir su worker. */
interface Openable {
  id: string;
  workerFactory?: () => WorkerLike;
}

export interface WorkerHostHandlers {
  /** Datos de un `onmessage` del worker (event.data). */
  onMessage: (data: unknown) => void;
  /** Un fallo del worker (`onerror`), ya con `preventDefault()` hecho; recibe el mensaje. */
  onError: (message: string) => void;
}

/** After an update of the site the old file is gone: reloading brings the new one. */
const DID_NOT_LOAD = 'no se pudo cargar. Probá recargar la página.';
/** An old browser, or one that has them turned off: `Worker` itself is not there. */
const NO_WORKERS = 'este navegador no puede crear uno.';

/**
 * Why a worker failed, from its `error` event or from what making it threw. A mistake inside it
 * comes with a message. If its file did not load the event has none: there never was a worker
 * (`loaded` is false).
 */
export function readFailure(failure: unknown): { message: string; loaded: boolean } {
  if (failure instanceof ReferenceError) return { message: NO_WORKERS, loaded: false };
  const message = (failure as { message?: string } | null)?.message;
  return message ? { message, loaded: true } : { message: DID_NOT_LOAD, loaded: false };
}

/**
 * Ciclo de vida de UN worker reusable por ejemplo: open idempotente + close +
 * el `onerror` con `preventDefault`. Estaba duplicado casi verbatim entre los
 * demo-services de worker único (message-exchange, error-handling): el mismo
 * guard de idempotencia (`openId === id && worker`), el mismo `close()` que
 * termina el worker, el mismo `onerror`. Cada servicio COMPONE un `WorkerHost`
 * (no hereda) y le pasa SU reacción a mensaje/error; el lifecycle es uno solo,
 * así arreglar un leak o cambiar la idempotencia se toca en un lugar. Dominio
 * puro: no depende de Angular.
 */
export class WorkerHost {
  private worker?: WorkerLike;
  private openId?: string;

  /**
   * Abre el worker del ejemplo. No-op si ya está abierto para el mismo id (no
   * reinicia al re-montar el layout / cambiar de theme). Si el ejemplo no trae
   * `workerFactory`, cierra lo que hubiera y no abre nada.
   */
  open(example: Openable, handlers: WorkerHostHandlers): void {
    if (this.openId === example.id && this.worker) {
      return;
    }
    this.close();
    if (!example.workerFactory) {
      return;
    }
    let worker: WorkerLike;
    try {
      worker = example.workerFactory();
    } catch (error) {
      // A moment later, as its `error` event would come: whoever opens it is still getting ready.
      queueMicrotask(() => handlers.onError(readFailure(error).message));
      return;
    }
    this.worker = worker;
    this.openId = example.id;
    worker.onmessage = (event: MessageEvent) => handlers.onMessage(event.data);
    worker.onerror = (event) => {
      (event as { preventDefault?: () => void })?.preventDefault?.();
      const { message, loaded } = readFailure(event);
      if (!loaded) this.close(); // waiting for it would be forever: the next open tries another
      handlers.onError(message);
    };
  }

  /** True si hay un worker abierto. */
  get isOpen(): boolean {
    return this.worker !== undefined;
  }

  /** Envía un mensaje al worker abierto (no-op si no hay ninguno). `transfer`: lo que cambia de dueño. */
  post(message: unknown, transfer: Transferable[] = []): void {
    this.worker?.postMessage(message, transfer);
  }

  /** Termina el worker y olvida el id. El estado del servicio lo limpia el servicio. */
  close(): void {
    this.worker?.terminate();
    this.worker = undefined;
    this.openId = undefined;
  }
}
