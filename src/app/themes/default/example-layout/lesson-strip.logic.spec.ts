import { STRIP_MS, stripPaths } from './lesson-strip.logic';

describe('stripPaths', () => {
  it('a page that never stopped has a mark per frame and nothing else', () => {
    expect(stripPaths({ ms: 50, frames: [16, 33.4] })).toEqual({
      job: 'M0 0H50V100H0Z',
      frames: 'M16 0V100M33 0V100',
      stuck: '',
    });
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
