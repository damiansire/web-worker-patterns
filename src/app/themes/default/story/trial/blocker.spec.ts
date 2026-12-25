import { Blocker } from './blocker';

const touch = (timeStamp: number) => ({ timeStamp }) as Event;

describe('blocker', () => {
  it('dice cuánto duró y cuántos toques se hicieron mientras tanto', async () => {
    const blocker = new Blocker();
    let from = 0;
    const running = blocker.run(() => {
      from = performance.now();
      while (performance.now() - from < 20);
      return 'listo';
    });
    await vi.waitFor(() => expect(from).toBeGreaterThan(0), { interval: 5 });
    // They arrive when the page is free again, with the time they were made.
    blocker.note(touch(from + 5));
    blocker.note(touch(from + 10));
    blocker.note(touch(from - 500));
    const { result, ms, touches } = await running;
    expect(result).toBe('listo');
    expect(ms).toBeGreaterThanOrEqual(20);
    expect(touches).toBe(2);
  });
});
