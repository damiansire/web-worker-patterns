import { afterEach, describe, expect, it, vi } from 'vitest';

describe('the frames of the tests', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('still come after somebody asked for one while a test had fake timers', async () => {
    const kept = requestAnimationFrame; // as GSAP does
    vi.useFakeTimers();
    kept(() => undefined);
    vi.useRealTimers();
    await expect(new Promise((got) => requestAnimationFrame(got))).resolves.toBeTypeOf('number');
  });

  it('can be cancelled', async () => {
    const drawn = vi.fn();
    const frame = window.requestAnimationFrame(drawn);
    expect(frame).toBeTypeOf('number');
    cancelAnimationFrame(frame);
    await new Promise((next) => requestAnimationFrame(next));
    expect(drawn).not.toHaveBeenCalled();
  });
});
