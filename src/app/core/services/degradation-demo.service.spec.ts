import { TestBed } from '@angular/core/testing';
import { PhotoJob } from '../domain/workers/photo.worker.logic';
import { WorkerLike } from '../domain/workers/worker-like';
import { DegradationDemoService } from './degradation-demo.service';
import { OldPhoto, PhotoDemoService } from './photo-demo.service';

/** Finishes what it is asked, like the worker of the lesson, unless it is broken. */
class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  constructor(private readonly broken: boolean) {}
  postMessage(): void {
    void Promise.resolve().then(() => {
      if (this.broken) this.onerror?.({ message: 'boom' });
      else this.onmessage?.({ data: { type: 'done', ms: 1 } } as MessageEvent);
    });
  }
  terminate(): void {
    this.onmessage = this.onerror = null;
  }
}

describe('DegradationDemoService', () => {
  const JOB: PhotoJob = { picture: 'camp', step: 60, passes: [1] };
  let svc: DegradationDemoService;
  let photo: PhotoDemoService;
  let broken: boolean;
  let born: number;
  let painted: number;
  const sheet = async (): Promise<OldPhoto> => ({ paint: () => painted++, lend: () => null });
  const fix = () => svc.fix(JOB, { main: sheet, worker: sheet });

  beforeEach(() => {
    TestBed.configureTestingModule({});
    svc = TestBed.inject(DegradationDemoService);
    photo = TestBed.inject(PhotoDemoService);
    photo.defer = (run) => run();
    photo.createWorker = () => {
      born++;
      return new FakeWorker(broken) as unknown as WorkerLike;
    };
    svc.supported.set(true);
    broken = false;
    born = painted = 0;
  });
  afterEach(() => svc.reset());

  it('with a worker the photo is its own, and main does not touch it', async () => {
    await fix();
    expect(photo.worker()?.done).toBe(true);
    expect([photo.main(), painted]).toEqual([null, 0]);
  });

  it('without one, main fixes the same one, and what the worker did stays', async () => {
    await fix();
    svc.off.set(true);
    await fix();
    expect([photo.main()?.done, painted]).toEqual([true, 1]);
    expect(photo.worker()?.done).toBe(true);
  });

  it('if the browser does not have workers, nobody tries to make one', async () => {
    svc.supported.set(false);
    await fix();
    expect(photo.main()?.done).toBe(true);
    expect(born).toBe(0);
  });

  it('if there are workers but this one fails, main does it all the same', async () => {
    broken = true;
    await fix();
    expect(photo.error()).toBe('boom');
    expect(photo.main()?.done).toBe(true);
    expect(photo.phase()).toBe('idle');
  });

  it('leaving halfway does not give the photo to main', async () => {
    const fixing = fix();
    svc.reset();
    await fixing;
    expect([photo.worker(), photo.main(), svc.off()]).toEqual([null, null, false]);
  });
});
