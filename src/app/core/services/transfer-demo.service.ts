import { Injectable, signal } from '@angular/core';
import { WorkerExample } from '../domain/examples/example.model';
import { afterNextPaint } from '../domain/thread-demo';
import {
  COPY_LIMIT_MS,
  copyPile,
  LittleThing,
  lotsFor,
  makeLot,
  packPile,
} from '../domain/workers/pile.worker.logic';
import { WorkerHost } from '../domain/workers/worker-host';

/** How something goes to the worker: a copy of it, or the very same one. */
export type Handing = 'copy' | 'give';
/** What main has to hand over: thousands of loose things, a photo, and one it will need again. */
export type ThingId = 'heap' | 'photo' | 'portrait';
/** `refused`: the browser does not let it go like that. `failed`: there is no worker any more. */
export type Outcome = 'sent' | 'refused' | 'failed';

/** What the worker says: that it has the thing, or the thing itself, if it gives it back. */
interface Answer {
  thing?: ArrayBuffer;
}

const MB = 1024 * 1024;
/** What a photo takes in memory: 16 megapixels, or 4 on a phone, which has less to spare. */
export const photoMb = (isPhone: boolean) => (isPhone ? 16 : 64);
/** Main gathers the loose things this long each time, in ms, so the page goes on answering. */
const SLICE_MS = 6;

/**
 * Handing something over to a worker, copied or given (example 07). Copying is what
 * `postMessage` does if nobody says otherwise, and it does it right there, in main: that is what
 * is measured. What is given (it goes in the transfer list) is not copied, and main is left with a
 * box of 0 bytes. Loose objects cannot be given: the browser says no, for real.
 */
@Injectable({ providedIn: 'root' })
export class TransferDemoService {
  /** Injectable, so the tests do not depend on the machine. */
  clock: () => number = () => performance.now();
  defer: (run: () => void) => void = afterNextPaint;
  device = (): { memoryGb?: number; isPhone: boolean } => ({
    memoryGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    isPhone: !matchMedia('(pointer: fine)').matches,
  });

  private readonly host = new WorkerHost();
  /** What main has: thousands of objects, or a block of memory. */
  private readonly has = new Map<ThingId, LittleThing[][] | ArrayBuffer>();
  /** Everything is in its place. It is another one each time, and the old ones are forgotten. */
  private ready = Promise.resolve();
  private round = 0;
  private answer: Promise<Answer | null> = Promise.resolve(null);
  private answered?: (data: Answer | null) => void;
  /** What it took to put something in a box, until it is sent. */
  private readonly packMs = new Map<ThingId, number>();

  /** Main is copying thousands of things one by one: the page does not answer. */
  readonly copying = signal(false);
  /** How long the last one that went each way kept main busy, in ms. */
  readonly busyMs = signal<Partial<Record<Handing, number>>>({});
  readonly error = signal<string | null>(null);

  open(example: WorkerExample): void {
    this.host.open(example, {
      onMessage: (data) => this.settle(data as Answer),
      onError: (message) => {
        this.error.set(message);
        this.settle(null);
      },
    });
  }

  /** Main has the three of them, new: it gathers them bit by bit, while the page goes on. */
  gather(): void {
    this.has.clear();
    this.packMs.clear();
    this.busyMs.set({});
    this.ready = this.fill(++this.round);
  }

  private async fill(round: number): Promise<void> {
    const { memoryGb, isPhone } = this.device();
    for (const id of ['photo', 'portrait'] as const) {
      await this.painted();
      if (round !== this.round) return;
      const photo = new ArrayBuffer(photoMb(isPhone) * MB);
      // Bytes that were never written may not take any memory yet, and copying them says nothing.
      new Uint8Array(photo).fill(7);
      this.has.set(id, photo);
    }
    const lots: LittleThing[][] = [];
    for (const total = lotsFor(memoryGb, isPhone); lots.length < total;) {
      await this.painted();
      if (round !== this.round) return;
      const start = this.clock();
      do lots.push(makeLot());
      while (lots.length < total && this.clock() - start < SLICE_MS);
    }
    this.has.set('heap', lots);
  }

  /** Hands it over. When it gets there, `arrived` knows. */
  async hand(id: ThingId, how: Handing): Promise<Outcome> {
    await this.ready;
    const thing = this.has.get(id);
    if (!thing || !this.host.isOpen || this.answered) return 'failed';
    this.error.set(null);
    this.wait();
    const ms = Array.isArray(thing)
      ? await this.handLoose(thing, how)
      : this.handBox(thing, how) + (this.packMs.get(id) ?? 0);
    if (ms === null) {
      this.settle(null);
      return 'refused';
    }
    this.packMs.delete(id);
    this.busyMs.update((all) => ({ ...all, [how]: ms }));
    return 'sent';
  }

  /** The worker has the last thing that was sent. */
  async arrived(): Promise<boolean> {
    return (await this.answer) !== null;
  }

  private async handLoose(lots: LittleThing[][], how: Handing): Promise<number | null> {
    if (how === 'give') {
      try {
        this.host.post({ thing: lots }, [lots as unknown as Transferable]);
      } catch {
        return null; // DataCloneError: only a few types can be given, and a plain object is not one
      }
    }
    this.copying.set(true);
    await this.painted();
    const { ms } = copyPile(
      lots,
      COPY_LIMIT_MS,
      (pile) => this.host.post({ thing: pile }),
      this.clock,
    );
    this.copying.set(false);
    return ms;
  }

  private handBox(box: ArrayBuffer, how: Handing): number {
    const start = this.clock();
    this.host.post({ thing: box }, how === 'give' ? [box] : []);
    return this.clock() - start;
  }

  /**
   * Main puts the loose things in a single box: now it is one block of memory. It is part of
   * sending it that way, and it is main who does it: its time goes with the box.
   */
  pack(id: ThingId): void {
    const lots = this.has.get(id);
    if (!Array.isArray(lots)) return;
    const start = this.clock();
    this.has.set(id, packPile(lots).buffer);
    this.packMs.set(id, this.clock() - start);
  }

  /** Main writes on it. It cannot if it gave it away: what it has left measures 0 bytes. */
  paint(id: ThingId): boolean {
    const box = this.has.get(id) as ArrayBuffer | undefined;
    if (!box) return false;
    try {
      new Uint8Array(box).fill(1, 0, 1000);
      return true;
    } catch {
      return false; // TypeError: the buffer is detached
    }
  }

  /** The worker gives back the last thing it got. */
  async takeBack(id: ThingId): Promise<boolean> {
    if (!this.host.isOpen || this.answered) return false;
    this.wait();
    this.host.post({ back: true });
    const thing = (await this.answer)?.thing;
    if (thing) this.has.set(id, thing);
    return thing !== undefined;
  }

  private wait(): void {
    this.answer = new Promise((answered) => (this.answered = answered));
  }
  private settle(data: Answer | null): void {
    const answered = this.answered;
    this.answered = undefined;
    answered?.(data);
  }
  private painted(): Promise<void> {
    return new Promise((done) => this.defer(done));
  }

  /** Lets go of everything: it is a lot of memory. */
  reset(): void {
    this.round++;
    this.host.close();
    this.settle(null);
    this.has.clear();
    this.packMs.clear();
    this.copying.set(false);
    this.busyMs.set({});
    this.error.set(null);
  }
}
