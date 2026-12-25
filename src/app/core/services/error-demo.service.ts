import { Injectable, signal } from '@angular/core';
import { WorkerExample } from '../domain/examples/example.model';
import { WorkerHost } from '../domain/workers/worker-host';

/** What main finds out about a task: what came back, or the error nobody caught in there. */
export type Outcome = { ok: true; keys: number } | { ok: false; message: string };

/**
 * Error handling (example 05). The worker reads a JSON and, if it is broken, the reading fails
 * for real. Nobody catches it in there, so main finds out by `onerror`. The worker stays alive:
 * the next task goes to the very same one.
 */
@Injectable({ providedIn: 'root' })
export class ErrorDemoService {
  private readonly host = new WorkerHost();
  private answer?: (outcome: Outcome | null) => void;

  /** The worker is not even there: its file did not load. It is not an `Outcome`. */
  readonly error = signal<string | null>(null);

  /** Opens the worker of the example (no-op if it is already open for the same one). */
  open(example: WorkerExample): void {
    this.host.open(example, {
      onMessage: (data) => this.settle({ ok: true, keys: (data as { keys: number }).keys }),
      onError: (message) => {
        if (this.host.isOpen) return this.settle({ ok: false, message });
        this.error.set(message);
        this.settle(null);
      },
    });
  }

  /** Gives the worker a text to read, one at a time. `null`: it did not go out, or was forgotten. */
  run(payload: string): Promise<Outcome | null> {
    if (!this.host.isOpen || this.answer) return Promise.resolve(null);
    this.error.set(null);
    this.host.post({ payload });
    return new Promise((answer) => (this.answer = answer));
  }

  private settle(outcome: Outcome | null): void {
    const answer = this.answer;
    this.answer = undefined;
    answer?.(outcome);
  }

  /** Forgets everything and ends the worker. */
  reset(): void {
    this.host.close();
    this.settle(null);
    this.error.set(null);
  }
}
