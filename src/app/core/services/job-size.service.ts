import { Injectable } from '@angular/core';
import { photoJob } from '../domain/job-size';
import { turnsIn } from '../domain/workers/effort';
import { Picture } from '../domain/workers/photo.pictures';
import { fixPhoto, PhotoJob } from '../domain/workers/photo.worker.logic';

/** Under the 50 ms from which a page starts to feel stuck. */
const TRY_MS = 40;
/** A small one is enough to try, and fits in that time on a slow phone too. */
const TRY_STEP = 5;

/** Sizes the jobs of the lessons by how long they take here, not by a number that fits all. */
@Injectable({ providedIn: 'root' })
export class JobSize {
  private readonly pointMs = new Map<Picture, number>();
  private turnsInMs?: number;

  /** A photo that takes about `ms` to fix. The first time, each one is tried for a moment. */
  photoFor(ms: number, picture: Picture, step = 1): PhotoJob {
    const pointMs = this.pointMs.get(picture) ?? tryOut(picture);
    this.pointMs.set(picture, pointMs);
    return photoJob(ms, pointMs, picture, step);
  }

  /** How many turns of work take about `ms`. The first call tries them for a moment. */
  turnsFor(ms: number): number {
    this.turnsInMs ??= turnsIn(TRY_MS) / TRY_MS;
    return Math.max(1, Math.round(ms * this.turnsInMs));
  }
}

/** What it takes here to read a point of that photo once, in ms. */
function tryOut(picture: Picture): number {
  const start = performance.now();
  const [{ rows, passes }] = fixPhoto({ picture, step: TRY_STEP, strips: 1, ms: TRY_MS });
  return (performance.now() - start) / ((rows.length / 4) * passes);
}
