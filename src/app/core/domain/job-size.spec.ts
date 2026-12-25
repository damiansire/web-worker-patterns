import { photoJob } from './job-size';
import { MIN_PASSES } from './workers/photo.worker.logic';

describe('a photo that takes as long as it is asked to', () => {
  /** What a point takes on a fast device and on a slow one. */
  const FAST = 0.0001;
  const SLOW = 0.0006;
  const passesOf = (ms: number, pointMs: number, step: number) => {
    const job = photoJob(ms, pointMs, 'beach', step);
    return 'passes' in job ? job.passes : [];
  };

  it.each([
    [1700, FAST, 1],
    [1700, SLOW, 1],
    [900, FAST, 2],
    [300, SLOW, 2],
    [60, FAST, 4],
  ])('about %i ms, with points of %f ms, in steps of %i', (ms, pointMs, step) => {
    const passes = passesOf(ms, pointMs, step);
    const each = (480 * 300) / step ** 2 / passes.length;
    const takes = passes.reduce((sum, times) => sum + times * each * pointMs, 0);
    expect(takes / ms).toBeGreaterThan(0.9);
    expect(takes / ms).toBeLessThan(1.1);
  });

  it('a long one comes in many strips, and a short one all at once', () => {
    expect(passesOf(1700, FAST, 1)).toHaveLength(25);
    expect(passesOf(300, FAST, 2)).toHaveLength(5);
    expect(passesOf(1, FAST, 5)).toHaveLength(1);
  });

  it('however little time there is, it is fixed: no grain is left', () => {
    expect(passesOf(0, SLOW, 5)).toEqual([MIN_PASSES]);
  });
});
