import { inSlices } from './slices';

/** A thread where every step takes `ms`, and a note of everything that happened in it. */
function thread(ms: number) {
  let time = 0;
  const log: (number | 'free')[] = [];
  return {
    log,
    now: () => time,
    step: (i: number) => {
      time += ms;
      log.push(i);
    },
    breathe: async () => {
      log.push('free');
    },
  };
}

describe('inSlices', () => {
  it('does every step in order, and lets go of the thread between pieces', async () => {
    const { log, step, now, breathe } = thread(4);
    const done = await inSlices(6, step, { sliceMs: 10, now, breathe });
    expect(log).toEqual([0, 1, 2, 'free', 3, 4, 5, 'free']);
    expect(done).toEqual({ pieces: 2, longestMs: 12 });
  });

  it('a step that is too long is a piece by itself: it can not be cut any further', async () => {
    const { log, step, now, breathe } = thread(50);
    const done = await inSlices(2, step, { sliceMs: 10, now, breathe });
    expect(log).toEqual([0, 'free', 1, 'free']);
    expect(done.longestMs).toBe(50);
  });

  it('stops where it is when told to', async () => {
    const { log, step, now, breathe } = thread(20);
    await inSlices(9, step, { sliceMs: 10, now, breathe, stopped: () => log.length >= 4 });
    expect(log).toEqual([0, 'free', 1, 'free']);
  });

  it('with nothing to do, it does nothing', async () => {
    const { log, step, now, breathe } = thread(1);
    expect(await inSlices(0, step, { now, breathe })).toEqual({ pieces: 0, longestMs: 0 });
    expect(log).toEqual([]);
  });
});
