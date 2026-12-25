import { Injectable, signal } from '@angular/core';
import { afterNextPaint } from '../domain/thread-demo';
import { createPhotoWorker } from '../domain/workers/photo.factory';
import {
  fixPhoto,
  PhotoJob,
  PhotoOrder,
  PhotoReport,
  Strip,
} from '../domain/workers/photo.worker.logic';
import { WorkerHost } from '../domain/workers/worker-host';
import { WorkerLike } from '../domain/workers/worker-like';
import { everyFrame } from '../utils/every-frame';

/** A job, done or in progress: how long it takes, and when the page got to draw meanwhile. */
export interface Run {
  ms: number;
  /** Every frame main drew during the job, counted from its start. */
  frames: readonly number[];
  /** The whole photo is fixed. */
  done: boolean;
}

/** An old photo on the page. Main puts the strips there himself, or lends it to a worker. */
export interface OldPhoto {
  paint(strip: Strip): void;
  /** Null if the browser can't: then the worker sends the strips. */
  lend(): OffscreenCanvas | null;
}

/** Another one each time: what was painted is not old any more, and what was lent never comes back. */
export type NewSheet = () => Promise<OldPhoto>;

/**
 * Lessons 04 and 13: the SAME photo fixed in two places. In main it takes the whole thread, so
 * nothing is drawn until it ends and it appears whole; a worker paints it strip by strip, main goes
 * on drawing meanwhile, and the frames it draws prove it.
 */
@Injectable({ providedIn: 'root' })
export class PhotoDemoService {
  /** Injectable, so the tests do not wait nor need a real worker. */
  clock: () => number = () => performance.now();
  defer: (run: () => void) => void = afterNextPaint;
  everyFrame: (run: () => void) => () => void = everyFrame;
  createWorker: () => WorkerLike = createPhotoWorker;

  private readonly host = new WorkerHost();
  private photo?: OldPhoto;
  private answered?: (done: boolean) => void;

  readonly phase = signal<'idle' | 'main' | 'worker'>('idle');
  readonly main = signal<Run | null>(null);
  readonly worker = signal<Run | null>(null);
  /** What the worker took to be born and answer something trivial. It is paid only once. */
  readonly birthMs = signal<number | null>(null);
  readonly error = signal<string | null>(null);

  /** Main does it. It starts on the next paint: what says "busy" has to be on screen by then. */
  async runMain(job: PhotoJob, sheet: NewSheet): Promise<void> {
    if (this.phase() !== 'idle') return;
    this.phase.set('main');
    this.main.set(null);
    const photo = await sheet();
    await new Promise<void>((painted) => this.defer(painted));
    if (this.phase() !== 'main') return; // the lesson was left
    const start = this.clock();
    for (const strip of fixPhoto(job)) photo.paint(strip); // <- here the whole page stops
    this.main.set({ ms: this.clock() - start, frames: [], done: true });
    this.phase.set('idle');
  }

  /** A worker does it. The one of the first time stays, waiting for more. */
  async runWorker(job: PhotoJob, sheet: NewSheet): Promise<void> {
    if (this.phase() !== 'idle') return;
    this.phase.set('worker');
    this.worker.set(null);
    this.error.set(null);
    const photo = await sheet();
    if (this.phase() !== 'worker') return; // the lesson was left
    if (await this.isBorn()) {
      const start = this.clock();
      const frames: number[] = [];
      const stop = this.everyFrame(() => {
        frames.push(this.clock() - start);
        this.worker.set({ ms: frames.at(-1)!, frames: [...frames], done: false });
      });
      const done = await this.ask(job, photo);
      stop();
      this.worker.set(done ? { ms: this.clock() - start, frames, done } : null);
    }
    this.phase.set('idle');
  }

  /** Another job: what was measured is not of this one. */
  clear(): void {
    this.main.set(null);
    this.worker.set(null);
  }

  reset(): void {
    this.host.close();
    this.answered?.(false);
    this.clear();
    this.birthMs.set(null);
    this.error.set(null);
    this.phase.set('idle');
  }

  private async isBorn(): Promise<boolean> {
    if (this.host.isOpen) return true;
    const start = this.clock();
    this.host.open(
      { id: 'photo', workerFactory: this.createWorker },
      {
        onMessage: (data) => {
          const report = data as PhotoReport;
          if (report.type === 'strip') this.photo?.paint(report.strip);
          else this.answered?.(true);
        },
        onError: (message) => {
          this.error.set(message);
          this.host.close();
          this.answered?.(false);
        },
      },
    );
    const born = await this.ask({ picture: 'beach', passes: [] });
    if (born) this.birthMs.set(this.clock() - start);
    return born;
  }

  /** Whether the worker did it: it may fail, or the lesson may be left halfway. */
  private ask(job: PhotoJob, photo?: OldPhoto): Promise<boolean> {
    const canvas = photo?.lend() ?? null;
    const order: PhotoOrder = { job, canvas };
    return new Promise((answered) => {
      this.answered = answered;
      this.photo = photo;
      this.host.post(order, canvas ? [canvas] : []);
    });
  }
}
