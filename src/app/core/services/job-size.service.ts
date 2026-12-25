import { Injectable } from '@angular/core';
import { JobSample, limitFor } from '../domain/job-size';
import { turnsIn } from '../domain/workers/effort';
import { countPrimesFor } from '../domain/workers/primes.worker.logic';

/** Under the 50 ms from which a page starts to feel stuck. */
const TRY_MS = 40;

/** Sizes the jobs of the lessons by how long they take here, not by a number that fits all. */
@Injectable({ providedIn: 'root' })
export class JobSize {
  private sample?: JobSample;
  private turnsInMs?: number;

  /** How far to count primes so it takes about `ms`. The first call tries it for a moment. */
  limitFor(ms: number): number {
    this.sample ??= { limit: countPrimesFor(TRY_MS).limit, ms: TRY_MS };
    return limitFor(ms, this.sample);
  }

  /** How many turns of work take about `ms`. The first call tries them for a moment. */
  turnsFor(ms: number): number {
    this.turnsInMs ??= turnsIn(TRY_MS) / TRY_MS;
    return Math.max(1, Math.round(ms * this.turnsInMs));
  }
}