import {
  colorAt,
  firstOnes,
  makeNames,
  PhotoJob,
  Picture,
  shrinkPhoto,
  shrinkRows,
  sortFor,
  sortNames,
} from './chores.worker.logic';

/** A clock that moves `ms` every time someone looks at it. */
const clockOf = (ms: number) => {
  let t = 0;
  return () => (t += ms);
};

describe('the photo', () => {
  const job: PhotoJob = { picture: 'hills', width: 32, height: 20, ms: 100 };

  it('is the same in one go and in strips', () => {
    const whole = shrinkRows(job, 3, 0, 20);
    const strips = [0, 5, 10, 15].flatMap((row) => [...shrinkRows(job, 3, row, row + 5)]);
    expect(strips).toEqual([...whole]);
  });

  it('is the average of the huge one', () => {
    // With one sample, each pixel is the color of its middle.
    const [r, g, b, a] = shrinkRows(job, 1, 0, 1);
    expect([r, g, b, a]).toEqual([...colorAt('hills', 0.025, 0.025), 255]);
  });

  it('tells the three pictures apart', () => {
    const pictures: Picture[] = ['hills', 'sea', 'night'];
    const skies = pictures.map((picture) => colorAt(picture, 0.75, 0.04).join());
    expect(new Set(skies).size).toBe(3);
  });

  it('comes whole, from above to below, whatever the height of the strips', () => {
    for (const each of [1, 6, 20]) {
      const strips = [...shrinkPhoto(job, each, clockOf(1))];
      expect(strips.map(({ from }) => from)).toEqual(
        Array.from({ length: Math.ceil(20 / each) }, (_, i) => i * each),
      );
      const bytes = strips.reduce((sum, { rows }) => sum + rows.length, 0);
      expect(bytes).toBe(32 * 20 * 4);
    }
  });
});

describe('the list', () => {
  it('is always the same for the same seed', () => {
    expect(makeNames(5, 4)).toEqual(makeNames(5, 4));
    expect(makeNames(5, 4)).not.toEqual(makeNames(5, 5));
  });

  it('gets sorted as in Spanish: the accents do not send anyone to the end', () => {
    const first = firstOnes(sortNames(makeNames(4000)), 3);
    expect(first).toEqual(['Acosta', 'Álvarez', 'Benítez']);
    expect(sortNames(['Olivera', 'Ñáñez', 'Núñez'])).toEqual(['Núñez', 'Ñáñez', 'Olivera']);
  });

  it('is as long as this device can sort in that time, and comes sorted', () => {
    const slow = sortFor(20, clockOf(10));
    const fast = sortFor(20, clockOf(1));
    expect(fast.length).toBeGreaterThan(slow.length);
    expect(firstOnes(fast, 3)).toEqual(['Acosta', 'Álvarez', 'Benítez']);
  });
});
