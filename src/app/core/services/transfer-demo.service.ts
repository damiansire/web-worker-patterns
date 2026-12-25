import { Injectable, signal } from '@angular/core';
import { WorkerExample } from '../domain/examples/example.model';
import { WorkerHost } from '../domain/workers/worker-host';

/** How a box goes to the worker: a copy of it, or the box itself. */
export type Handing = 'copy' | 'give';

/** What a photo of 16 megapixels takes in memory. */
export const BOX_BYTES = 64 * 1024 * 1024;

/**
 * The same box of data, copied or given (example 07). Copying is what `postMessage` does if
 * nobody says otherwise, and it does it right there, in main: that is what is measured. Given
 * (the box goes in the transfer list) nothing is copied, and main is left with a box of 0 bytes.
 */
@Injectable({ providedIn: 'root' })
export class TransferDemoService {
  /** Injectable, so the tests do not depend on the machine. */
  clock: () => number = () => performance.now();

  private readonly host = new WorkerHost();
  private box = new ArrayBuffer(0);
  private arrived?: (bytes: number | null) => void;

  /** What main has right now, as the browser tells it. */
  readonly mainBytes = signal(0);
  /** How long each way kept main busy. */
  readonly mainMs = signal<Partial<Record<Handing, number>>>({});
  readonly error = signal<string | null>(null);

  open(example: WorkerExample): void {
    this.host.open(example, {
      onMessage: (data) => this.settle((data as { bytes: number }).bytes),
      onError: (message) => {
        this.error.set(message);
        this.settle(null);
      },
    });
    this.newBox();
  }

  /** Main has a full box: the same one, or another if it gave it away. */
  newBox(): void {
    if (!this.box.byteLength) {
      this.box = new ArrayBuffer(BOX_BYTES);
      // Bytes that were never written may not take any memory yet, and copying them says nothing.
      new Uint8Array(this.box).fill(7);
    }
    this.mainBytes.set(this.box.byteLength);
  }

  /** Sends the box. Resolves with what the worker got (`null`: it failed, or it was forgotten). */
  send(how: Handing): Promise<number | null> {
    if (!this.host.isOpen || this.arrived) return Promise.resolve(null);
    this.error.set(null);
    const start = this.clock();
    this.host.post({ box: this.box }, how === 'give' ? [this.box] : []);
    const ms = this.clock() - start;
    this.mainMs.update((all) => ({ ...all, [how]: ms }));
    this.mainBytes.set(this.box.byteLength);
    return new Promise((arrived) => (this.arrived = arrived));
  }

  private settle(bytes: number | null): void {
    const arrived = this.arrived;
    this.arrived = undefined;
    arrived?.(bytes);
  }

  reset(): void {
    this.host.close();
    this.settle(null);
    this.box = new ArrayBuffer(0);
    this.mainBytes.set(0);
    this.mainMs.set({});
    this.error.set(null);
  }
}
