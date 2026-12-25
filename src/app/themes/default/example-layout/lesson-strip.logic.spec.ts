import { STRIP_MS, stripPaths } from './lesson-strip.logic';

describe('stripPaths', () => {
  it('a page that never stopped has marks where its frames were, and nothing else', () => {
    expect(stripPaths({ ms: 90, frames: [16, 66.4] })).toEqual({
      job: 'M0 0H90V100H0Z',
      frames: 'M16 0V100M66 0V100',
      stuck: '',
    });
  });

  it.each([60, 144])('at %i frames per second there is air between the marks', (rate) => {
    const frames = Array.from({ length: rate }, (_, i) => ((i + 1) * 1000) / rate);
    const marks = stripPaths({ ms: 1000, frames }).frames.match(/M\d+/g)!;
    const at = marks.map((mark) => Number(mark.slice(1)));
    const apart = at.slice(1).map((t, i) => t - at[i]);
    expect(Math.min(...apart)).toBeGreaterThanOrEqual(45);
    expect(Math.max(...apart)).toBeLessThan(65);
  });

  it('a page that drew nothing is a single block, as long as the job', () => {
    expect(stripPaths({ ms: 1700, frames: [] })).toEqual({
      job: 'M0 0H1700V100H0Z',
      frames: '',
      stuck: 'M0 0H1700V100H0Z',
    });
  });

  it('a stop in the middle is where it was, and nothing goes out of the strip', () => {
    const { stuck } = stripPaths({ ms: 9000, frames: [16, 400, 416] });
    expect(stuck).toBe(`M16 0H400V100H16ZM416 0H${STRIP_MS}V100H416Z`);
  });

  it('a job too short to be felt stops nothing, and can still be seen', () => {
    const { job, stuck } = stripPaths({ ms: 0.5, frames: [] });
    expect(stuck).toBe('');
    expect(job).toBe('M0 0H10V100H0Z');
  });
});
