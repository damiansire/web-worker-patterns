import { Injectable, signal } from '@angular/core';
import { isSharedMemorySupported } from '@worker-patterns/core';
import { WorkerExample } from '../domain/examples/example.model';
import {
  Hand,
  PAINTERS,
  paintHalf,
  readWall,
  someTime,
  WALL_BYTES,
} from '../domain/workers/wall.worker.logic';
import { WorkerHost } from '../domain/workers/worker-host';
import { everyFrame } from '../utils/every-frame';

/** How a wall was painted: with turns or without them, and how long each brick took. */
export interface Paint {
  turns: boolean;
  /** About how long a painter takes with a brick, in ms. */
  paceMs: number;
}

/**
 * Shared memory (example 12): two real workers paint the same wall, and the wall is a
 * `SharedArrayBuffer`. Nobody tells main how it goes: it looks at that memory on every frame.
 * Without the permission of the server there is no shared memory: the same two painters take
 * turns in main (`supported` is false, and the lesson has to say so).
 */
@Injectable({ providedIn: 'root' })
export class SharedMemoryDemoService {
  /** Injectable, so the tests do not wait. */
  pause: (ms: number) => Promise<void> = (ms) => new Promise((over) => setTimeout(over, ms));

  private readonly hosts = Array.from({ length: PAINTERS }, () => new WorkerHost());
  private readonly ended: ((ok: boolean) => void)[] = [];

  readonly supported = signal(isSharedMemorySupported());
  readonly wall = signal<readonly Hand[][]>(blankWall());
  /** What is being painted now, and what was painted last. */
  readonly painting = signal<Paint | null>(null);
  readonly last = signal<Paint | null>(null);
  /** How many bricks got painted, without turns and with them. */
  readonly painted = signal<{ free?: number; turns?: number }>({});
  readonly error = signal<string | null>(null);

  /** The painters are born before they are needed: the two start at the same time. */
  open(example: WorkerExample): void {
    if (!this.supported()) return;
    this.hosts.forEach((host, painter) =>
      host.open(example, {
        onMessage: () => this.ended[painter]?.(true),
        onError: (message) => {
          this.error.set(message);
          this.dismiss();
        },
      }),
    );
  }

  async paint(example: WorkerExample, paint: Paint): Promise<void> {
    if (this.painting()) return;
    this.error.set(null);
    this.open(example);
    this.painting.set(paint);
    const memory = this.supported()
      ? new SharedArrayBuffer(WALL_BYTES)
      : new ArrayBuffer(WALL_BYTES);
    const wall = new Int32Array(memory);
    const look = () => {
      // Whoever left halfway has a blank wall, and a frame that was on its way must not paint it.
      if (this.painting() === paint) this.wall.set(readWall(wall));
    };
    const stop = everyFrame(look);
    const ended = await Promise.all(
      this.hosts.map((host, painter) => {
        if (!this.supported()) return this.pretend(wall, painter, paint);
        host.post({ memory, painter, ...paint });
        return new Promise<boolean>((end) => (this.ended[painter] = end));
      }),
    );
    stop();
    if (this.painting() !== paint) return; // the lesson was left halfway
    if (ended.every(Boolean)) {
      look();
      const painted = this.wall().filter((hands) => hands.length).length;
      this.painted.update((all) => ({ ...all, [paint.turns ? 'turns' : 'free']: painted }));
      this.last.set(paint);
    } else {
      this.wall.set(blankWall());
      this.last.set(null);
    }
    this.painting.set(null);
  }

  reset(): void {
    this.painting.set(null);
    this.dismiss();
    this.wall.set(blankWall());
    this.last.set(null);
    this.painted.set({});
    this.error.set(null);
  }

  /** The same painter, in main: it does not share its time with anybody for real. */
  private async pretend(wall: Int32Array, painter: number, paint: Paint): Promise<boolean> {
    for (const share of paintHalf(wall, painter, paint.turns)) {
      await this.pause(someTime(paint.paceMs, share));
      if (this.painting() !== paint) return false; // the lesson was left halfway
    }
    return true;
  }

  private dismiss(): void {
    this.hosts.forEach((host) => host.close());
    this.ended.forEach((end) => end(false));
  }
}

const blankWall = () => readWall(new Int32Array(WALL_BYTES / Int32Array.BYTES_PER_ELEMENT));
