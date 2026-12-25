import { placeStars, Sky, STARS } from './six.stars';

const sky: Sky = { w: 300, h: 80, title: { x: 100, y: 25, w: 100, h: 30 } };

/** Always the same numbers, so that the test doesn't depend on luck. */
const seeded = (seed = 5) => {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
};

describe('the stars of the page', () => {
  // A clock that says every star took its share, so that all of them try about the same.
  let time = 0;
  const stars = [
    ...placeStars(
      () => sky,
      STARS * 1000,
      () => (time += 500),
      seeded(),
    ),
  ];

  it('all stay on the page', () => {
    for (const { x, y } of stars) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(sky.w);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(sky.h);
    }
  });

  it('go around the title, not over it', () => {
    const { title } = sky;
    const over = stars.filter(
      ({ x, y }) => x > title.x && x < title.x + title.w && y > title.y && y < title.y + title.h,
    );
    expect(over).toEqual([]);
  });

  it('keep away from each other', () => {
    const closest = Math.min(
      ...stars.flatMap((a, i) => stars.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y))),
    );
    expect(closest).toBeGreaterThan(5);
  });

  it('are always the same number, and nobody waits for the clock', () => {
    expect(stars.length).toBe(STARS);
  });
});
