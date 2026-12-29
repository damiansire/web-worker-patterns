import { inSlices } from '../../../../core/domain/slices';
import { createChoresWorker } from '../../../../core/domain/workers/chores.factory';
import {
  ChoreOrder,
  ChoreReport,
  firstOnes,
  PhotoJob,
  shrinkPhoto,
  sortFor,
  Strip,
} from '../../../../core/domain/workers/chores.worker.logic';
import { WorkerLike } from '../../../../core/domain/workers/worker-like';
import * as blocker from './blocker';
import type { Job, Slot } from './six.deal';
import { placeStars, Sky, Star, STARS } from './six.stars';
import type { Trip } from './six.words';

/**
 * Who really does the jobs of "Seis cajas": main in one go, main in small pieces, or a worker.
 * Nothing here waits for a clock, and every time that comes out of here was measured.
 */

/** What the page lends to whoever has to put something on it. */
export interface PageDesk {
  /** A new canvas in its hole, over what was there. */
  newPhoto(slot: Slot, size: { width: number; height: number }): HTMLCanvasElement;
  /** The page as it is now: how much sky there is, and where its title. */
  sky(): Sky;
  addStars(stars: readonly Star[]): void;
}

/** What a job leaves behind. */
export interface Result {
  total?: number;
  first?: readonly string[];
}
export interface Blocked extends Result, blocker.Blocked {}
export interface Away extends Result, Trip {
  /** He couldn't: this is what the browser told him. */
  noPage?: string;
}

const PHOTO = { width: 240, height: 150 };
/** How long each big job takes, about, with nobody in the way. */
const PHOTO_MS = 1600;
const STARS_MS = 1700;
const SORT_MS = 1400;

const photoOf = ({ picture }: Job): PhotoJob => ({
  picture: picture ?? 'hills',
  ...PHOTO,
  ms: PHOTO_MS,
});

interface Waiting {
  from: number;
  queued: boolean;
  /** Only when he can't paint it himself. */
  paint?: (strip: Strip) => void;
  /** Only when he can: another one over his, for what he painted. */
  paintAgain?: () => (strip: Strip) => void;
  done: (away: Away) => void;
  failed: (error: Error) => void;
}

export class SixWorks {
  private worker: WorkerLike | null = null;
  private readonly waiting = new Map<number, Waiting>();
  private lastId = 0;
  private left = false;
  private readonly blocker = new blocker.Blocker();

  constructor(
    private readonly desk: PageDesk,
    private readonly createWorker: () => WorkerLike = createChoresWorker,
  ) {}

  /** He is really at it, or has something waiting. */
  get busy(): boolean {
    return this.waiting.size > 0;
  }

  /** The whole job, in one go, right here. */
  now(job: Job): Result {
    switch (job.kind) {
      case 'photo': {
        const paint = this.photoFor(job);
        for (const strip of shrinkPhoto(photoOf(job))) paint(strip);
        return {};
      }
      case 'stars': {
        const sky = this.desk.sky();
        this.desk.addStars([...placeStars(() => sky, STARS_MS)]);
        return {};
      }
      case 'sort':
        return { first: firstOnes(sortFor(SORT_MS), 3) };
      case 'sum':
        return { total: job.numbers.reduce((sum, n) => sum + n, 0) };
      case 'button':
        return {};
    }
  }

  /** The same, for a big one: what is on the screen stays there until it is over. */
  async block(job: Job): Promise<Blocked> {
    const { result, ms, touches } = await this.blocker.run(() => this.now(job));
    return { ...result, ms, touches };
  }

  noteTouch(event: Event): void {
    this.blocker.note(event);
  }

  /** In pieces, with the page answering in between. `left` goes from 1 to 0. */
  async inPieces(job: Job, left: (share: number) => void): Promise<{ longestMs: number }> {
    const [steps, step] = job.kind === 'photo' ? this.photoByRows(job) : this.starsOneByOne();
    return inSlices(
      steps,
      (i) => {
        step();
        left(1 - (i + 1) / steps);
      },
      { stopped: () => this.left },
    );
  }

  /** In the worker. If he is busy, it waits there for its turn. */
  away(job: Job): Promise<Away> {
    return new Promise((done, failed) => {
      const worker = this.start();
      if (!worker) {
        // A moment later, as its `error` event would come: by then the next box is on its way.
        setTimeout(() => failed(new Error('worker')));
        return;
      }
      const id = ++this.lastId;
      const queued = this.busy;
      const { order, transfer, paint, paintAgain } = this.orderFor(id, job);
      this.waiting.set(id, { from: performance.now(), queued, paint, paintAgain, done, failed });
      worker.postMessage(order, transfer);
    });
  }

  destroy(): void {
    this.left = true;
    this.worker?.terminate();
    this.waiting.clear();
  }

  /** A new photo in its hole of the page, and how to paint a strip of it. */
  private photoFor(job: Job): (strip: Strip) => void {
    const ctx = this.desk.newPhoto(job.slot, PHOTO).getContext('2d');
    return ({ rows, from }) => ctx?.putImageData(new ImageData(rows, PHOTO.width), 0, from);
  }

  private photoByRows(job: Job): [number, () => void] {
    const paint = this.photoFor(job);
    const rows = shrinkPhoto(photoOf(job), 1);
    return [PHOTO.height, () => paint(rows.next().value as Strip)];
  }

  private starsOneByOne(): [number, () => void] {
    const stars = placeStars(() => this.desk.sky(), STARS_MS);
    return [STARS, () => this.desk.addStars([stars.next().value as Star])];
  }

  private orderFor(
    id: number,
    job: Job,
  ): Pick<Waiting, 'paint' | 'paintAgain'> & { order: ChoreOrder; transfer: Transferable[] } {
    const plain = (order: ChoreOrder) => ({ order, transfer: [] });
    if (job.kind === 'sum') return plain({ id, type: 'sum', numbers: job.numbers });
    if (job.kind === 'sort') return plain({ id, type: 'sort', ms: SORT_MS });
    if (job.kind !== 'photo') return plain({ id, type: 'page' });
    // He paints it himself, and the page sees it appear even while main is with something else.
    if ('transferControlToOffscreen' in HTMLCanvasElement.prototype) {
      const canvas = this.desk.newPhoto(job.slot, PHOTO).transferControlToOffscreen();
      return {
        order: { id, type: 'photo', job: photoOf(job), canvas },
        transfer: [canvas],
        // Firefox forgets what is on that one once he lets go of it.
        paintAgain: () => this.photoFor(job),
      };
    }
    const order: ChoreOrder = { id, type: 'photo', job: photoOf(job), canvas: null };
    return { order, transfer: [], paint: this.photoFor(job) };
  }

  /**
   * Before the first box, so that its trip isn't longer than the others. Null in a browser without
   * workers: it is said when a box goes to him.
   */
  start(): WorkerLike | null {
    if (this.worker) return this.worker;
    let worker: WorkerLike;
    try {
      worker = this.createWorker();
    } catch {
      return null;
    }
    worker.onmessage = ({ data }: MessageEvent<ChoreReport>) => this.onReport(data);
    worker.onerror = () => {
      worker.terminate();
      this.worker = null; // the next job gets a new one
      const lost = [...this.waiting.values()];
      this.waiting.clear();
      for (const { failed } of lost) failed(new Error('worker'));
    };
    this.worker = worker;
    return worker;
  }

  private onReport(report: ChoreReport): void {
    const order = this.waiting.get(report.id);
    if (!order) return;
    if (report.type === 'rows') {
      order.paint?.(report);
      return;
    }
    this.waiting.delete(report.id);
    const { queued } = order;
    const totalMs = performance.now() - order.from;
    if (report.type === 'no-page') {
      order.done({ noPage: report.reason, ms: 0, totalMs, queued });
    } else {
      const { ms, total, first, painted } = report;
      if (painted && order.paintAgain) painted.forEach(order.paintAgain());
      order.done({ ms, totalMs, queued, total, first });
    }
  }
}
