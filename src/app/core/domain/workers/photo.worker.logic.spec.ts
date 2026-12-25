import { colorAt, PHOTO, PICTURES } from './photo.pictures';
import { fixPhoto, oldPhoto, paintStrip, Strip } from './photo.worker.logic';

/** A clock that moves `ms` every time someone looks at it: once each time a strip is read. */
const clockOf = (ms: number) => {
  let t = 0;
  return () => (t += ms);
};

/** The big photo has a lot to work on: this one has the same to say, and a slow machine is in time. */
const step = 5;
const across = PHOTO.width / step;

const whole = (strips: Iterable<Strip>) => {
  const photo = new Uint8ClampedArray(across * (PHOTO.height / step) * 4);
  for (const { from, rows } of strips) photo.set(rows, from * across * 4);
  return photo;
};

/** The farthest a color of a point is from what it was when the photo was new. */
const faded = (photo: Uint8ClampedArray, new_: readonly number[], x: number, y: number) => {
  const at = (y * across + x) * 4;
  return Math.max(...new_.map((color, i) => Math.abs(color - photo[at + i])));
};

describe('the photo to fix', () => {
  it('comes out the very same when somebody else works each strip as much', () => {
    const byMain = [...fixPhoto({ picture: 'camp', step, strips: 25, ms: 300 }, clockOf(1))];
    const byWorker = fixPhoto({
      picture: 'camp',
      step,
      passes: byMain.map(({ passes }) => passes),
    });
    expect(whole(byWorker)).toEqual(whole(byMain));
  });

  it('gets its colors back, and loses its grain', () => {
    for (const picture of PICTURES) {
      const fixed = whole(fixPhoto({ picture, step, passes: Array(25).fill(20) }));
      const old = oldPhoto(picture, step);
      const wall = colorAt(picture, 10, 10);
      expect(faded(fixed, wall, 2, 2)).toBeLessThan(12);
      expect(faded(old, wall, 2, 2)).toBeGreaterThan(24);
    }
  });

  it('can be made smaller, with the same colors in the same places', () => {
    const small = oldPhoto('beach', 2);
    expect(small).toHaveLength((PHOTO.width / 2) * (PHOTO.height / 2) * 4);
    const whole = oldPhoto('beach');
    const at = (photo: Uint8ClampedArray, x: number, y: number, across: number) =>
      photo.slice((y * across + x) * 4, (y * across + x) * 4 + 4);
    expect(at(small, 5, 5, PHOTO.width / 2)).toEqual(at(whole, 10, 10, PHOTO.width));
    expect(at(small, 200, 140, PHOTO.width / 2)).toEqual(at(whole, 400, 280, PHOTO.width));
  });

  it('lasts the same on a fast device and on a slow one', () => {
    const worked = (each: number) => {
      const clock = clockOf(each);
      const start = clock();
      const strips = [...fixPhoto({ picture: 'beach', step, strips: 4, ms: 200 }, clock)];
      return { ms: clock() - start, passes: strips.reduce((sum, strip) => sum + strip.passes, 0) };
    };
    const fast = worked(1);
    const slow = worked(3);
    expect(Math.abs(fast.ms - 200)).toBeLessThan(20);
    expect(Math.abs(slow.ms - 200)).toBeLessThan(20);
    expect(fast.passes).toBeGreaterThan(slow.passes * 2);
  });

  it('does not count what goes by between a strip and the next, with the thread let go', () => {
    let t = 0;
    const strips = fixPhoto({ picture: 'snow', step, strips: 4, ms: 80 }, () => (t += 1));
    const passes: number[] = [];
    for (const strip of strips) {
      passes.push(strip.passes);
      t += 500;
    }
    expect(passes.every((n) => Math.abs(n - passes[0]) < 3)).toBe(true);
  });

  it('comes whole, from above to below, in as many strips as it is asked for', () => {
    for (const strips of [1, 4, 7, 25, 100]) {
      let next = 0;
      for (const { from, rows } of fixPhoto({ picture: 'cake', passes: Array(strips).fill(1) })) {
        expect(from).toBe(next);
        next += rows.length / (PHOTO.width * 4);
      }
      expect(next).toBe(PHOTO.height);
    }
  });

  it('can be a small one: less work, and the same colors in the same places', () => {
    const [strip, ...others] = fixPhoto({ picture: 'beach', step, passes: [20] });
    expect(others).toEqual([]);
    const { width, rows } = strip;
    expect(width).toBe(across);
    expect(rows).toHaveLength(((PHOTO.width * PHOTO.height) / step ** 2) * 4);
    for (const [x, y] of [
      [2, 2],
      [80, 55],
    ]) {
      const at = (y * width! + x) * 4;
      const new_ = colorAt('beach', x * step, y * step);
      new_.forEach((color, i) => expect(Math.abs(color - rows[at + i])).toBeLessThan(12));
    }
  });

  it('a small one comes in strips too, and the canvas is made as small as it is', () => {
    vi.stubGlobal(
      'ImageData',
      class {
        constructor(
          readonly data: Uint8ClampedArray,
          readonly width: number,
        ) {}
      },
    );
    const canvas = { width: PHOTO.width, height: PHOTO.height };
    const put: [across: number, tall: number, at: number][] = [];
    const putImageData = ({ data, width }: ImageData, _: number, at: number) =>
      put.push([width, data.length / width / 4, at]);
    for (const strip of fixPhoto({ picture: 'snow', step: 2, passes: [1, 1, 1] })) {
      paintStrip({ canvas, putImageData }, strip);
    }
    vi.unstubAllGlobals();
    expect(canvas).toEqual({ width: 240, height: 150 });
    expect(put).toEqual([
      [240, 50, 0],
      [240, 50, 50],
      [240, 50, 100],
    ]);
  });
});
