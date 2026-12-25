import { inject, Injectable, signal } from '@angular/core';
import { WorkerExample } from '../domain/examples/example.model';
import { addUrgent, answerFirst, lineOf, PendingRequest, sendUpTo } from '../domain/request-line';
import { WorkerHost } from '../domain/workers/worker-host';
import { JobSize } from './job-size.service';

/** All at once, or a few without an answer at the same time. */
export type Pace = 'all' | 'few';

/** How a round went, in ms from its start. */
export interface Round {
  totalMs: number;
  /** When the urgent one came, and when it was answered. */
  urgentFrom: number;
  urgentTo: number;
}

export const REQUESTS = 40;
/** How many can be without an answer when they go a few at a time. */
export const FEW = 3;
const JOB_MS = 90;
/** The urgent one comes with this many already answered, whichever the pace is. */
const URGENT_AFTER = 14;

/**
 * Backpressure (example 11): the same requests for one worker, all at once or a few at a time,
 * and an urgent one that comes halfway. The rule is the same in both: it goes ahead of what
 * main still has. Whether that is of any use depends on how much was already sent.
 */
@Injectable({ providedIn: 'root' })
export class BackpressureDemoService {
  /** Injectable, so the tests do not depend on the machine. */
  clock: () => number = () => performance.now();
  private readonly jobs = inject(JobSize);
  private readonly host = new WorkerHost();
  private answered?: (ok: boolean) => void;

  readonly line = signal<readonly PendingRequest[]>(lineOf(REQUESTS - 1));
  readonly pace = signal<Pace | null>(null);
  readonly rounds = signal<Partial<Record<Pace, Round>>>({});
  readonly error = signal<string | null>(null);

  async run(example: WorkerExample, pace: Pace): Promise<void> {
    if (this.pace()) return;
    this.pace.set(pace);
    this.error.set(null);
    this.line.set(lineOf(REQUESTS - 1));
    const round = await this.round(example, pace);
    if (round) this.rounds.update((rounds) => ({ ...rounds, [pace]: round }));
    this.pace.set(null);
  }

  reset(): void {
    this.host.close();
    this.answered?.(false);
    this.line.set(lineOf(REQUESTS - 1));
    this.rounds.set({});
    this.error.set(null);
    this.pace.set(null);
  }

  /** Null if the worker failed or the page was left. */
  private async round(example: WorkerExample, pace: Pace): Promise<Round | null> {
    const limit = this.jobs.limitFor(JOB_MS); // before the clock: the first time it takes a while
    if (!(await this.isBorn(example))) return null;
    const room = pace === 'all' ? Infinity : FEW;
    const start = this.clock();
    let urgentFrom = 0;
    let urgentTo = 0;
    this.send(room, limit);
    for (let answers = 1; answers <= REQUESTS; answers++) {
      if (!(await this.nextAnswer())) return null;
      const urgent = this.line().find(({ at }) => at === 'worker')?.urgent;
      if (urgent) urgentTo = this.clock() - start;
      this.line.update(answerFirst);
      this.send(room, limit);
      if (answers === URGENT_AFTER) {
        urgentFrom = this.clock() - start;
        this.line.update(addUrgent);
        this.send(room, limit);
      }
    }
    return { totalMs: this.clock() - start, urgentFrom, urgentTo };
  }

  private send(room: number, limit: number): void {
    const before = this.line().filter(({ at }) => at === 'main').length;
    this.line.update((line) => sendUpTo(line, room));
    const after = this.line().filter(({ at }) => at === 'main').length;
    for (let i = after; i < before; i++) this.host.post({ command: 'compute', limit });
  }

  /** It is born once and stays: the first round does not pay for it. */
  private isBorn(example: WorkerExample): Promise<boolean> | true {
    if (this.host.isOpen) return true;
    this.host.open(example, {
      onMessage: () => this.answered?.(true),
      onError: (message) => {
        this.error.set(message);
        this.host.close();
        this.answered?.(false);
      },
    });
    const born = this.nextAnswer();
    this.host.post({ command: 'compute', limit: 1 });
    return born;
  }

  private nextAnswer(): Promise<boolean> {
    return new Promise((answered) => (this.answered = answered));
  }
}
