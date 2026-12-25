import { turnsIn, work } from './effort';

describe('the work of the closed boxes', () => {
  it('is the same for whoever does it, and not the same for another box', () => {
    expect(work(1000)).toBe(work(1000));
    expect(work(1000)).not.toBe(work(1001));
  });

  it('fits as many turns as the device can do in that time', () => {
    const clockOf = (each: number) => {
      let t = 0;
      return () => (t += each);
    };
    const fast = turnsIn(100, clockOf(1));
    expect(fast).toBe(turnsIn(100, clockOf(2)) * 2);
    expect(turnsIn(0, clockOf(1))).toBeGreaterThan(0);
  });
});
