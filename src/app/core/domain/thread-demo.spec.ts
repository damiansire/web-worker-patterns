import { afterNextPaint } from './thread-demo';

describe('afterNextPaint', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('waits for the frame, and then one task more: only by then is that frame on screen', () => {
    vi.useFakeTimers();
    let frame: () => void = () => undefined;
    vi.stubGlobal('requestAnimationFrame', (paint: () => void) => {
      frame = paint;
      return 1;
    });
    const run = vi.fn();

    afterNextPaint(run);
    vi.runAllTimers();
    expect(run).not.toHaveBeenCalled(); // no frame yet

    frame();
    expect(run).not.toHaveBeenCalled(); // the frame is being drawn
    vi.runAllTimers();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('where nobody draws, it is just the next task', () => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', undefined);
    const run = vi.fn();

    afterNextPaint(run);
    expect(run).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(run).toHaveBeenCalledTimes(1);
  });
});
