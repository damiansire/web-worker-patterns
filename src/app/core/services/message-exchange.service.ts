import { computed, Injectable, signal } from '@angular/core';
import { WorkerExample } from '../domain/examples/example.model';
import { WorkerHost } from '../domain/workers/worker-host';

/** What came back from the worker, and how long the whole trip took, waiting included. */
export interface Reply {
  text: string;
  roundTripMs: number;
}

/**
 * Intercambio de mensajes main <-> worker (ejemplo 03): manda un texto, espera la
 * respuesta y mide la ida y vuelta. De a uno: mientras uno está en camino, no sale otro.
 */
@Injectable({ providedIn: 'root' })
export class MessageExchangeService {
  /** Reloj inyectable para tests deterministas. */
  clock: () => number = () => (typeof performance !== 'undefined' ? performance.now() : 0);

  private readonly host = new WorkerHost();
  private nextId = 0;
  private readonly waiting = signal<{
    id: number;
    sentAt: number;
    answer: (reply: Reply | null) => void;
  } | null>(null);

  /** True mientras esperamos la respuesta de un envío. */
  readonly pending = computed(() => this.waiting() !== null);
  /** Mensaje del último fallo de worker (null = ninguno). Lo muestra la UI. */
  readonly error = signal<string | null>(null);

  /** Abre el worker del ejemplo (no-op si ya está abierto para el mismo). */
  open(example: WorkerExample): void {
    this.host.open(example, {
      onMessage: (data) => this.receive(data as { id?: number; text?: string }),
      onError: (message) => {
        this.error.set(message);
        // Sin esto, un fallo tras un send dejaría a la pantalla esperando para siempre.
        this.settle(null);
      },
    });
  }

  /** Manda un texto y espera su respuesta. `null`: no salió, o el worker falló. */
  send(text: string): Promise<Reply | null> {
    const trimmed = text.trim();
    if (!trimmed || !this.host.isOpen || this.waiting()) return Promise.resolve(null);
    const id = this.nextId++;
    this.error.set(null);
    const sentAt = this.clock();
    // Posted before the screen changes, so the time shown is not the time main spends drawing.
    this.host.post({ id, text: trimmed });
    return new Promise((answer) => this.waiting.set({ id, sentAt, answer }));
  }

  private receive(data: { id?: number; text?: string }): void {
    const sent = this.waiting();
    if (!sent || data.id !== sent.id) return;
    // Sub-milisegundo: redondear a entero daría siempre 0.
    const roundTripMs = Math.round((this.clock() - sent.sentAt) * 100) / 100;
    this.settle({ text: String(data.text ?? ''), roundTripMs });
  }

  private settle(reply: Reply | null): void {
    const sent = this.waiting();
    this.waiting.set(null);
    sent?.answer(reply);
  }

  /** Olvida todo y termina el worker. */
  reset(): void {
    this.host.close();
    this.settle(null);
    this.error.set(null);
  }
}
