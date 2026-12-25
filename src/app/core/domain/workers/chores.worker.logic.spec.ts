import {
  colorAt,
  firstOnes,
  makeNames,
  namesFor,
  PhotoJob,
  Picture,
  samplesFor,
  shrinkRows,
  sortNames,
} from './chores.worker.logic';

/** A clock that moves `ms` every time someone looks at it. */
const clockOf = (ms: number) => {
  let t = 0;
  return () => (t += ms);
};

describe('the photo', () => {
  const job: PhotoJob = { picture: 'hills', width: 32, height: 20, samples: 3 };

  it('is the same in one go and in strips', () => {
    const whole = shrinkRows(job, 0, 20);
    const strips = [0, 5, 10, 15].flatMap((row) => [...shrinkRows(job, row, row + 5)]);
    expect(strips).toEqual([...whole]);
  });

  it('is the average of the huge one', () => {
    // With one sample, each pixel is the color of its middle.
    const [r, g, b, a] = shrinkRows({ ...job, samples: 1 }, 0, 1);
    expect([r, g, b, a]).toEqual([...colorAt('hills', 0.025, 0.025), 255]);
  });

  it('tells the three pictures apart', () => {
    const pictures: Picture[] = ['hills', 'sea', 'night'];
    const skies = pictures.map((picture) => colorAt(picture, 0.75, 0.04).join());
    expect(new Set(skies).size).toBe(3);
  });

  it('is bigger on a fast device than on a slow one, and never out of measure', () => {
    const size = { width: 40, height: 25 };
    const fast = samplesFor(1600, size, clockOf(0.2));
    const slow = samplesFor(1600, size, clockOf(2));
    expect(fast).toBeGreaterThan(slow);
    expect(samplesFor(1e9, size, clockOf(1))).toBeLessThanOrEqual(64);
    expect(samplesFor(0.001, size, clockOf(1))).toBeGreaterThanOrEqual(3);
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

  it('is longer on a fast device than on a slow one', () => {
    expect(namesFor(1400, clockOf(1))).toBeGreaterThan(namesFor(1400, clockOf(8)));
    expect(namesFor(1400, clockOf(100_000))).toBe(5000);
  });
});
