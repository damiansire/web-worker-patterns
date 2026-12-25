import { Injectable, signal } from '@angular/core';
import { WorkerExample } from '../domain/examples/example.model';
import { afterNextPaint } from '../domain/thread-demo';
import { ClockPainter, ClockPalette } from '../domain/workers/offscreen-canvas.worker.logic';
import { countPrimesFor } from '../domain/workers/primes.worker.logic';
import { WorkerHost } from '../domain/workers/worker-host';

/** Where a clock is painted, and in which colors. */
export interface ClockFace {
  canvas: HTMLCanvasElement;
  palette: ClockPalette;
}

/** How long main counts primes: enough for its clock to be missed. */
const BUSY_MS = 2000;

/**
 * Two clocks that are the same one (example 14): main paints the first and a worker the second,
 * whose canvas it was given for good. When main gets a heavy job the difference is seen, and it
 * is measured too: how long each clock went without being painted.
 */
@Injectable({ providedIn: 'root' })
export class OffscreenCanvasDemoService {
  /** Injectable, so the tests do not wait nor compute for real. */
  defer: (run: () => void) => void = afterNextPaint;
  work: () => void = () => void countPrimesFor(BUSY_MS);

  private readonly host = new WorkerHost();
  private mainClock?: ClockPainter;
  /** Only where a worker cannot paint: main paints the two of them. */
  private spareClock?: ClockPainter;
  private toldGap?: (ms: number) => void;

  /** If not, main paints both, and the lesson has to say so. */
  readonly supported = signal('transferControlToOffscreen' in HTMLCanvasElement.prototype);
  readonly running = signal(false);
  readonly blocked = signal(false);
  /** The longest each one went without being painted while main was busy, in ms. */
  readonly gaps = signal<{ main: number; worker: number } | null>(null);
  readonly error = signal<string | null>(null);

  /** The canvas of the worker is given away: each one can be opened only once. */
  open(example: WorkerExample, main: ClockFace, worker: ClockFace): void {
    this.close();
    this.mainClock = painter(main);
    if (!this.supported()) {
      this.spareClock = painter(worker);
      return;
    }
    this.host.open(example, {
      onMessage: (ms) => this.toldGap?.(ms as number),
      onError: (message) => {
        this.error.set(message);
        this.host.close();
        this.toldGap?.(0);
      },
    });
    const canvas = worker.canvas.transferControlToOffscreen();
    this.host.post({ type: 'init', canvas, palette: worker.palette }, [canvas]);
  }

  run(): void {
    if (!this.mainClock) return;
    this.running.set(true);
    const startedAt = this.mainClock.run();
    this.spareClock?.run(startedAt);
    this.host.post({ type: 'run', startedAt });
  }

  pause(): void {
    this.running.set(false);
    this.mainClock?.stop();
    this.spareClock?.stop();
    this.host.post({ type: 'stop' });
  }

  /** Main counts primes. What says that it is busy has to be on screen by then: next paint. */
  async block(): Promise<void> {
    if (this.blocked() || !this.running()) return;
    this.blocked.set(true);
    await new Promise<void>((painted) => this.defer(painted));
    this.mainClock?.watch();
    this.spareClock?.watch();
    this.host.post({ type: 'watch' });
    this.work(); // <- here the whole page stops
    // Its clock only finds out how long it was gone when it paints again.
    await new Promise<void>((painted) => this.defer(painted));
    const main = this.mainClock?.gap() ?? 0;
    const worker = this.spareClock?.gap() ?? (await this.askGap());
    if (this.blocked() && !this.error()) this.gaps.set({ main, worker });
    this.blocked.set(false);
  }

  close(): void {
    this.pause();
    this.host.close();
    this.toldGap?.(0);
    this.mainClock = undefined;
    this.spareClock = undefined;
    this.blocked.set(false);
    this.gaps.set(null);
    this.error.set(null);
  }

  private async askGap(): Promise<number> {
    if (!this.host.isOpen) return 0;
    return new Promise((told) => {
      this.toldGap = told;
      this.host.post({ type: 'gap' });
    });
  }
}

const painter = ({ canvas, palette }: ClockFace) =>
  new ClockPainter(canvas.getContext('2d')!, canvas.width, palette);
