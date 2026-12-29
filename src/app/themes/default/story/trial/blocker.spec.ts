import { Blocker } from './blocker';

const touch = (timeStamp: number) => ({ timeStamp }) as Event;

describe('blocker', () => {
  it('dice cuánto duró y cuántos toques se hicieron mientras tanto', async () => {
    const blocker = new Blocker();
    const { result, ms, touches } = await blocker.run(() => {
      const from = performance.now();
      while (performance.now() - from < 20);
      // They arrive when the page is free again, with the time they were made.
      setTimeout(() => {
        for (const after of [5, 10, -500]) blocker.note(touch(from + after));
      });
      return 'listo';
    });
    expect(result).toBe('listo');
    expect(ms).toBeGreaterThanOrEqual(20);
    expect(touches).toBe(2);
  });
});
