import { limitFor } from './job-size';

describe('limitFor', () => {
  const cost = (n: number) => n ** 1.5 / Math.log(n);
  const sample = { limit: 200_000, ms: 40 };

  it.each([1, 10, 40, 300, 1700])('asks for a job of about %i ms', (ms) => {
    const expected = (cost(limitFor(ms, sample)) / cost(sample.limit)) * sample.ms;
    expect(expected / ms).toBeGreaterThan(0.97);
    expect(expected / ms).toBeLessThan(1.03);
  });

  it('there is always something to count', () => {
    expect(limitFor(0, sample)).toBeGreaterThan(0);
  });
});
