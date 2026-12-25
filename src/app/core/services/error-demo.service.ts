import { computed, Injectable, signal } from '@angular/core';
import { WorkerExample } from '../domain/examples/example.model';
import { Box, Job, News } from '../domain/workers/risky.worker.logic';
import { WorkerHost } from '../domain/workers/worker-host';
import { everyFrame } from '../utils/every-frame';

/** What main got to know about a box. The times are in ms, since it was sent. */
export interface Report {
  /** It said that it was halfway. */
  halfAt?: number;
  end?: { how: 'done' | 'fired'; at: number } | { how: 'failed'; at: number; message: string };
}

/** How long main goes without news before it stops expecting any, in ms. */
export const PATIENCE_MS = 2500;

const JOBS: Record<Box, Job> = {
  heavy: { box: 'heavy' },
  broken: { box: 'broken', text: '{"hasta":' },
  endless: { box: 'endless' },
};

/**
 * Lesson 05: main only knows about a worker what reaches it. An error does, by itself. Silence
 * does not: there is a clock for that, which starts again with each piece of news, and when it
 * runs out main can end the worker and get another one.
 */
@Injectable({ providedIn: 'root' })
export class ErrorDemoService {
  /** Injectable, so the tests do not wait for real. */
  clock: () => number = () => performance.now();
  everyFrame: typeof everyFrame = everyFrame;

  private readonly host = new WorkerHost();
  private example?: WorkerExample;
  private sentAt = 0;
  private stopClock?: () => void;

  /** The last box that was sent. */
  readonly box = signal<Box | null>(null);
  /** What came of each box the last time it was sent. */
  readonly reports = signal<Partial<Record<Box, Report>>>({});
  readonly report = computed(() => {
    const box = this.box();
    return (box && this.reports()[box]) ?? null;
  });
  readonly isWaiting = computed(() => this.report() !== null && !this.report()!.end);
  /** For how long main has not heard a thing, in ms. It stays there when its patience ends. */
  readonly silence = signal(0);
  readonly isLate = computed(() => this.silence() >= PATIENCE_MS);
  /** Which worker this is: every time one is ended, the next one is another. */
  readonly worker = signal(1);
  /** The worker is not even there: its file did not load. */
  readonly error = signal<string | null>(null);

  /** Opens the worker of the example (no-op if it is already open). */
  open(example: WorkerExample): void {
    this.example = example;
    this.host.open(example, {
      onMessage: (data) => {
        if ((data as News) === 'done') return this.finish({ how: 'done', at: this.sinceSent() });
        this.note({ halfAt: this.sinceSent() });
        this.startClock();
      },
      onError: (message) => {
        if (this.host.isOpen) {
          return this.finish({ how: 'failed', at: this.sinceSent(), message });
        }
        this.error.set(message);
        this.restClock();
        this.box.set(null);
      },
    });
  }

  /** One box at a time. */
  send(box: Box): void {
    if (!this.host.isOpen || this.isWaiting()) return;
    this.error.set(null);
    this.box.set(box);
    this.reports.update((all) => ({ ...all, [box]: {} }));
    this.sentAt = this.clock();
    this.host.post(JOBS[box]);
    this.startClock();
  }

  /** Main stops waiting: the worker is cut there, whatever it was doing. */
  fire(): void {
    if (!this.isWaiting()) return;
    this.host.close();
    this.finish({ how: 'fired', at: this.sinceSent() });
  }

  /** Another worker, in the place of the one that was ended. */
  hire(): void {
    if (!this.example || this.host.isOpen) return;
    this.open(this.example);
    this.worker.update((n) => n + 1);
  }

  /** Forgets everything and ends the worker. */
  reset(): void {
    this.host.close();
    this.example = undefined;
    this.restClock();
    this.box.set(null);
    this.reports.set({});
    this.worker.set(1);
    this.error.set(null);
  }

  private finish(end: Report['end']): void {
    if (!this.isWaiting()) return;
    this.restClock();
    this.note({ end });
  }

  private note(news: Report): void {
    const box = this.box();
    if (box) this.reports.update((all) => ({ ...all, [box]: { ...all[box], ...news } }));
  }

  private startClock(): void {
    this.restClock();
    const since = this.clock();
    this.stopClock = this.everyFrame(() => {
      this.silence.set(Math.min(PATIENCE_MS, this.clock() - since));
      if (this.isLate()) this.stopClock?.();
    });
  }

  private restClock(): void {
    this.stopClock?.();
    this.silence.set(0);
  }

  private sinceSent(): number {
    return this.clock() - this.sentAt;
  }
}
