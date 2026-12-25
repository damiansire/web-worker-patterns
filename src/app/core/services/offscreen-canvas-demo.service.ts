import { Injectable, signal } from '@angular/core';
import { Point } from '../domain/bridge';
import { cross, Crossing, hear, lead, orderFor, START } from '../domain/bridge-crossing';
import { WorkerExample } from '../domain/examples/example.model';
import { afterNextPaint } from '../domain/thread-demo';
import { News } from '../domain/workers/bridge.worker.logic';
import { WalkerLook } from '../domain/workers/bridge.worker.paint';
import {
  ClockPainter,
  ClockPalette,
  realTime,
} from '../domain/workers/offscreen-canvas.worker.logic';
import { countPrimesFor } from '../domain/workers/primes.worker.logic';
import { WorkerHost } from '../domain/workers/worker-host';

/** Where a clock is painted, and in which colors. */
export interface ClockFace {
  canvas: HTMLCanvasElement;
  palette: ClockPalette;
}

/** Where the worker paints itself crossing the bridge, and what it looks like. */
export interface BridgeScene {
  canvas: HTMLCanvasElement;
  look: WalkerLook;
}

type Told = { type: 'gap'; ms: number } | { type: 'walker'; news: News };

/** How long main counts primes: enough to miss its clock, and to cross the whole bridge. */
const BUSY_MS = 2400;

/**
 * Lesson 14, the two halves of the truth about a worker that paints. Two clocks that are the same
 * one: main paints the first and a worker the second, and with main busy only the second goes on
 * (how long each one went without being painted is measured). And a bridge that the worker
 * crosses: there it goes on too, but where to is something that main has to tell it.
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
  /** What main knows about the bridge. */
  readonly crossing = signal<Crossing>(START);
  /** When main was busy for the last time: what was said or touched then is heard afterwards. */
  private busy = { from: 0, to: 0 };
  /** When the walker was told to walk for the last time. */
  private toldAt = 0;

  /** The canvases of the worker are given away: each one can be opened only once. */
  open(example: WorkerExample, main: ClockFace, worker: ClockFace, bridge?: BridgeScene): void {
    this.close();
    this.mainClock = painter(main);
    if (!this.supported()) {
      this.spareClock = painter(worker);
      return;
    }
    this.host.open(example, {
      onMessage: (data) => {
        const told = data as Told;
        if (told.type === 'gap') this.toldGap?.(told.ms);
        else this.hear(told.news);
      },
      onError: (message) => {
        this.error.set(message);
        this.host.close();
        this.toldGap?.(0);
      },
    });
    const canvas = worker.canvas.transferControlToOffscreen();
    this.host.post({ type: 'init', canvas, palette: worker.palette }, [canvas]);
    if (!bridge) return;
    const river = bridge.canvas.transferControlToOffscreen();
    this.host.post({ type: 'bridge', canvas: river, look: bridge.look }, [river]);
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

  /** The worker goes to the other side of the bridge, and main tells it where to turn. */
  cross(): void {
    this.tell(cross(this.crossing()));
  }

  /** The worker goes to where the finger is. `touchedAt`: in the time all the threads share. */
  lead(finger: Point, touchedAt = realTime.now()): void {
    this.tell(lead(this.crossing(), finger, this.wasBusy(touchedAt)));
  }

  /** With the map it does not need main to know where to turn. */
  giveMap(has: boolean): void {
    this.host.post({ type: 'map', has });
    this.crossing.update((c) => ({
      ...c,
      hasMap: has,
      late: false,
      ending: has ? c.ending : null,
    }));
  }

  /**
   * Main counts primes. What says that it is busy has to be on screen by then: next paint. The
   * first time there are only the clocks to look at; after that, it also sends the worker to the
   * other side right before, so nobody has to be quick to catch it on the bridge.
   */
  async block(): Promise<void> {
    if (this.blocked() || !this.mainClock) return;
    this.blocked.set(true);
    if (!this.running()) this.run();
    const { doing, ending } = this.crossing();
    if (doing !== 'walk' && (ending || this.gaps())) this.cross();
    else this.crossing.update((c) => ({ ...c, byFinger: false, late: false }));
    await new Promise<void>((painted) => this.defer(painted));
    this.mainClock?.watch();
    this.spareClock?.watch();
    this.host.post({ type: 'watch' });
    const from = realTime.now();
    this.work(); // <- here the whole page stops
    this.busy = { from, to: realTime.now() };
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
    this.crossing.set(START);
    this.toldAt = 0;
  }

  private hear(news: News): void {
    const { time } = news;
    this.tell(hear(this.crossing(), news, this.wasBusy(time), time < this.toldAt));
  }

  /** If there is something to tell the walker now, main tells it. */
  private tell(next: Crossing): void {
    const order = orderFor(next);
    this.crossing.set(order ? { ...next, told: order.toward } : next);
    if (!order) return;
    this.host.post({ type: 'go', order });
    if (order.toward) this.toldAt = realTime.now();
  }

  private wasBusy(time: number): boolean {
    return time >= this.busy.from && time <= this.busy.to;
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
