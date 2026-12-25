import { Injectable, signal } from '@angular/core';
import { buildBox, CopyCurve, CopyPoint, median, rulerFor } from '../domain/clone-cost';
import { WorkerExample } from '../domain/examples/example.model';
import { WorkerHost } from '../domain/workers/worker-host';

/** The boxes of a curve, in megas. */
export const BOX_SIZES = [1, 2, 3, 4, 5, 6, 7, 8];
export const HEAVIEST_MB = BOX_SIZES[BOX_SIZES.length - 1];
/** Where the chart starts, in ms. A slow device gets a longer one. */
const RULER = 100;
/** Each box is copied a few times and the median counts. */
const TRIES = 3;

/**
 * What a copy costs main (example 15). `postMessage` copies the box right there, before it leaves,
 * so the time is taken around that call and it is all of main. Nothing is made up: every point
 * is a box that was really sent.
 */
@Injectable({ providedIn: 'root' })
export class CloneCostDemoService {
  /** Injectable, so the tests do not depend on the machine. */
  clock: () => number = () => performance.now();

  private readonly host = new WorkerHost();
  private arrived?: () => void;

  /** One per way of cutting the box; the last one measured goes last. */
  readonly curves = signal<readonly CopyCurve[]>([]);
  readonly running = signal(false);
  /** The top of the chart, in ms: chosen once for this device, and all the curves share it. */
  readonly ruler = signal(RULER);
  readonly error = signal<string | null>(null);

  /** Measures the whole curve. `most`: the most pieces there are to choose, to pick the ruler. */
  async measure(example: WorkerExample, pieces: number, most: number): Promise<void> {
    if (this.running()) return;
    this.running.set(true);
    this.error.set(null);
    this.host.open(example, {
      onMessage: () => this.arrived?.(),
      onError: (message) => {
        this.error.set(message);
        this.host.close();
        this.arrived?.();
      },
    });
    // The first copies pay for the start, and tell how fast this device is.
    const first = await this.copy(1, most / HEAVIEST_MB);
    if (first !== null && !this.curves().length) {
      this.ruler.set(Math.max(RULER, rulerFor(first * HEAVIEST_MB * 2)));
    }
    const points: CopyPoint[] = [];
    for (const mb of BOX_SIZES) {
      const ms = await this.copy(mb, Math.max(1, Math.round((pieces * mb) / HEAVIEST_MB)));
      if (ms === null) break;
      points.push({ mb, ms });
      this.ruler.update((ruler) => Math.max(ruler, rulerFor(ms)));
      this.curves.update((all) => [
        ...all.filter((curve) => curve.pieces !== pieces),
        { pieces, points: [...points] },
      ]);
    }
    this.running.set(false);
  }

  /** How long main was busy copying that box. `null`: the worker is not there any more. */
  private async copy(mb: number, pieces: number): Promise<number | null> {
    const box = buildBox(mb, pieces);
    const tries: number[] = [];
    while (tries.length < TRIES) {
      if (!this.host.isOpen) return null;
      const start = this.clock();
      this.host.post(box);
      tries.push(this.clock() - start);
      // The next one waits, so the worker is not opening the previous one meanwhile.
      await new Promise<void>((arrived) => (this.arrived = arrived));
    }
    return median(tries);
  }

  reset(): void {
    this.host.close();
    this.arrived?.();
    this.curves.set([]);
    this.ruler.set(RULER);
    this.error.set(null);
  }
}
