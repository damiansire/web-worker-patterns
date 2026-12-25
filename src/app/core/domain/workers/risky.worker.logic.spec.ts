import { Job, News, openBox } from './risky.worker.logic';

/** Opens a box with a clock that goes on by itself, and tells what was said and when. */
function opened(job: Job): { said: [News, number][]; tookMs: number } {
  let time = 0;
  const said: [News, number][] = [];
  openBox(
    job,
    (news) => said.push([news, time]),
    () => (time += 100),
  );
  return { said, tookMs: time };
}

describe('the three boxes of lesson 05', () => {
  it('the heavy one says that it is halfway, and then that it finished', () => {
    const { said, tookMs } = opened({ box: 'heavy' });
    expect(said.map(([news]) => news)).toEqual(['half', 'done']);
    expect(said[0][1] / tookMs).toBeCloseTo(0.5);
  });

  it('the broken one fails for real, with the error of the browser', () => {
    expect(() => opened({ box: 'broken', text: '{"hasta' })).toThrow(SyntaxError);
  });

  it('the endless one never says a thing, and does not eat the battery for ever', () => {
    const { said, tookMs } = opened({ box: 'endless' });
    expect(said).toEqual([]);
    expect(tookMs).toBeGreaterThan(4000);
    expect(tookMs).toBeLessThan(6000);
  });
});
