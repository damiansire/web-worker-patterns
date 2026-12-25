import {
  ClockPainter,
  ClockPalette,
  clockText,
  Ctx2D,
  drawClock,
  handTurn,
  ThreadTime,
} from './offscreen-canvas.worker.logic';

const palette: ClockPalette = { face: '#fff', ink: '#111', hand: '#e8a' };

/** Writes down what is painted and where. */
function fakeCtx() {
  const texts: string[] = [];
  const points: number[] = [];
  const nothing = () => undefined;
  const ctx = {
    clearRect: nothing,
    beginPath: nothing,
    closePath: nothing,
    stroke: nothing,
    fill: nothing,
    arc: nothing,
    strokeRect: nothing,
    fillRect: (x: number, y: number, width: number, height: number) =>
      void points.push(x, y, x + width, y + height),
    moveTo: (x: number, y: number) => void points.push(x, y),
    lineTo: (x: number, y: number) => void points.push(x, y),
    fillText: (text: string, x: number, y: number) => {
      texts.push(text);
      points.push(x, y);
    },
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    lineCap: 'round',
    lineJoin: 'round',
    globalAlpha: 1,
    font: '',
    textAlign: 'center',
  } satisfies Record<keyof Ctx2D, unknown> as unknown as Ctx2D;
  return { ctx, texts, points };
}

describe('the clock of example 14', () => {
  it('the hand goes round and starts over', () => {
    expect(handTurn(0)).toBe(0);
    expect(handTurn(3000)).toBeCloseTo(Math.PI);
    expect(handTurn(7500)).toBeCloseTo(handTurn(1500));
  });

  it('the time is written the way it is read in Spanish', () => {
    expect(clockText(0)).toBe('0,00 s');
    expect(clockText(12_340)).toBe('12,34 s');
  });

  it('everything it paints is inside the canvas', () => {
    const { ctx, texts, points } = fakeCtx();
    drawClock(ctx, 12_340, 200, palette);
    expect(texts).toEqual(['12,34 s']);
    expect(points.every((n) => n > 0 && n < 200)).toBe(true);
  });
});

describe('ClockPainter', () => {
  let now: number;
  let frame: (() => void) | undefined;
  const time: ThreadTime = {
    now: () => now,
    onNextFrame: (run) => {
      frame = run;
      return 1;
    },
    cancelFrame: () => (frame = undefined),
  };
  const passes = (ms: number) => {
    now += ms;
    frame?.();
  };

  beforeEach(() => {
    now = 1000;
    frame = undefined;
  });

  it('paints itself still, and it does not move until it is told to', () => {
    const { ctx, texts } = fakeCtx();
    const clock = new ClockPainter(ctx, 200, palette, time);
    expect(texts).toEqual(['0,00 s']);
    expect(frame).toBeUndefined();
    clock.run();
    passes(500);
    expect(texts.at(-1)).toBe('0,50 s');
  });

  it('stopped it stays where it was, and goes on from there', () => {
    const { ctx, texts } = fakeCtx();
    const clock = new ClockPainter(ctx, 200, palette, time);
    clock.run();
    passes(500);
    clock.stop();
    passes(9000);
    expect(clock.elapsedMs).toBe(500);
    clock.run();
    passes(100);
    expect(texts.at(-1)).toBe('0,60 s');
  });

  it('told when the other one started, it says the same as that one', () => {
    const [one, other] = [fakeCtx(), fakeCtx()];
    const startedAt = new ClockPainter(one.ctx, 200, palette, time).run();
    passes(1500);
    new ClockPainter(other.ctx, 200, palette, time).run(startedAt); // it was born later
    passes(500);
    expect(other.texts.at(-1)).toBe('2,00 s');
  });

  it('says the longest it went without painting, only since it was asked to watch', () => {
    const clock = new ClockPainter(fakeCtx().ctx, 200, palette, time);
    clock.run();
    passes(3000);
    clock.watch();
    passes(16);
    passes(2000); // its thread was busy
    passes(16);
    expect(clock.gap()).toBe(2000);
  });
});
