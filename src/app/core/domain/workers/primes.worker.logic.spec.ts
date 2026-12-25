import { countPrimesFor, countPrimesUpTo } from './primes.worker.logic';

describe('primes worker logic', () => {
  it('counts primes up to a limit (inclusive)', () => {
    expect(countPrimesUpTo(10)).toBe(4); // 2, 3, 5, 7
    expect(countPrimesUpTo(2)).toBe(1); // 2
    expect(countPrimesUpTo(13)).toBe(6); // 2,3,5,7,11,13
  });

  it('returns 0 below the first prime', () => {
    expect(countPrimesUpTo(1)).toBe(0);
    expect(countPrimesUpTo(0)).toBe(0);
  });

  it('works for a fixed time and says how far it got', () => {
    let t = 0;
    const short = countPrimesFor(10, () => (t += 5));
    t = 0;
    const long = countPrimesFor(40, () => (t += 5));
    expect(short.limit).toBeGreaterThan(1);
    expect(long.limit).toBeGreaterThan(short.limit);
  });

  it('goes on from where the piece before ended: no number is counted twice or skipped', () => {
    let t = 0;
    const clock = () => (t += 5);
    const first = countPrimesFor(10, clock);
    const second = countPrimesFor(10, clock, first.limit);
    expect(second.limit).toBeGreaterThan(first.limit);
    expect(first.count + second.count).toBe(countPrimesUpTo(second.limit));
  });

  it('asks for the same job on the other side: same limit, same primes', () => {
    let t = 0;
    const timed = countPrimesFor(30, () => (t += 5));
    expect(countPrimesUpTo(timed.limit)).toBe(timed.count);
  });
});
