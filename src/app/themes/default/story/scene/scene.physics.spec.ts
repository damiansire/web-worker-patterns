import {
  AIR,
  BETWEEN_FRAMES_MS,
  createFrameGate,
  flight,
  frameTime,
  HAND_X,
  handFor,
  jugglePoint,
  MAX_STEP,
  offTheSign,
  onHisEyes,
  onTheSign,
  seeded,
  SLOTS,
  slotFor,
  spread,
  spring,
  stepSprings,
} from './scene.physics';

describe('scene physics', () => {
  it('un resorte golpeado oscila y vuelve a su objetivo', () => {
    const s = spring(0, 180, 12);
    s.v = 400;
    let crossedBack = false;
    for (let i = 0; i < 400; i++) {
      stepSprings([s], 1 / 60);
      if (s.x < 0) crossedBack = true;
    }
    expect(crossedBack).toBe(true);
    expect(Math.abs(s.x)).toBeLessThan(0.01);
    expect(Math.abs(s.v)).toBeLessThan(0.1);
  });

  it('un delta enorme (hilo congelado) no lo hace explotar', () => {
    const big = spring(0);
    big.v = 50;
    stepSprings([big], 3);
    const small = spring(0);
    small.v = 50;
    stepSprings([small], MAX_STEP);
    expect(big.x).toBeCloseTo(small.x, 10);
  });

  it('el pseudoazar es determinista y queda en [0, 1)', () => {
    for (let k = 0; k < 200; k++) {
      const v = seeded(k);
      expect(v).toBe(seeded(k));
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    expect(seeded(1)).not.toBe(seeded(2));
  });

  it('la pelota va por arriba de una mano a la otra, y vuelve por atrás sin saltos', () => {
    expect(jugglePoint(AIR / 2).y).toBeLessThan(-150);
    for (let p = 0; p < 1; p += 0.01) {
      const at = jugglePoint(p);
      expect(at.behind).toBe(p >= AIR);
      const next = jugglePoint(p + 0.001);
      expect(Math.hypot(next.x - at.x, next.y - at.y)).toBeLessThan(2);
    }
  });

  it('las que tiene a la vez no se tocan en el aire', () => {
    for (let turn = 0; turn < 1; turn += 0.01) {
      const inTheAir = Array.from({ length: SLOTS }, (_, i) =>
        jugglePoint(turn + i / SLOTS),
      ).filter((at) => !at.behind);
      inTheAir.forEach((a, i) => {
        inTheAir.slice(i + 1).forEach((b) => {
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(32);
        });
      });
    }
  });

  it('una pelota nueva entra cuando le toca pasar por la mano, y dos nunca en el mismo lugar', () => {
    const taken = new Set<number>();
    for (let i = 0; i < SLOTS; i++) {
      const turn = i * 0.21;
      const slot = slotFor(taken, turn, 0);
      expect(taken.has(slot)).toBe(false);
      if (i < 3) {
        const phase = (turn + slot / SLOTS) % 1;
        expect(Math.min(phase, 1 - phase)).toBeLessThanOrEqual(1.5 / SLOTS);
      }
      taken.add(slot);
    }
    expect(slotFor(taken, 0.3, 0)).toBe(-1);
  });

  it('toques lo que toques, tu pelota no pasa por encima del cartel con su nombre', () => {
    for (let x = -110; x <= 110; x += 10) {
      for (let y = -150; y <= 60; y += 10) {
        const from = offTheSign({ x, y });
        const hand = { x: handFor(from), y: 0 };
        for (let p = 0; p <= 1; p += 0.05) {
          expect(onTheSign(flight(from, hand, p)), `${x},${y} at ${p}`).toBe(false);
        }
        expect(flight(from, hand, 0)).toEqual(from);
        expect(flight(from, hand, 1).x).toBeCloseTo(Math.sign(hand.x) * HAND_X);
      }
    }
  });

  it('muchos toques en el mismo lugar se leen todos, quedan cerca y no tapan ni el cartel ni los ojos', () => {
    for (const spot of [
      { x: 0, y: -90 },
      { x: 8, y: 2 },
    ]) {
      const balls = spread(
        Array.from({ length: SLOTS }, () => spot),
        34,
      );
      balls.forEach((a, i) => {
        expect(Math.hypot(a.x - spot.x, a.y - spot.y)).toBeLessThan(150);
        expect(onTheSign(a)).toBe(false);
        expect(onHisEyes(a)).toBe(false);
        balls.slice(i + 1).forEach((b) => {
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(34);
        });
      });
    }
  });
});

describe('frame pacing gate', () => {
  const drawsIn = (hz: number, frames = 120) => {
    const shouldDraw = createFrameGate();
    let drawn = 0;
    for (let i = 0; i < frames; i++) {
      if (shouldDraw((i * 1000) / hz)) drawn += 1;
    }
    return drawn;
  };

  it('draws the first frame and enforces the exact gap threshold', () => {
    const shouldDraw = createFrameGate(BETWEEN_FRAMES_MS);
    expect(shouldDraw(0)).toBe(true);
    expect(shouldDraw(BETWEEN_FRAMES_MS - 0.01)).toBe(false);
    expect(shouldDraw(BETWEEN_FRAMES_MS)).toBe(true);
    expect(shouldDraw(BETWEEN_FRAMES_MS + 5)).toBe(false);
    expect(shouldDraw(BETWEEN_FRAMES_MS * 2)).toBe(true);
  });

  it('draws every frame at 60, 90, and 100 Hz without skipping', () => {
    expect(drawsIn(60)).toBe(120);
    expect(drawsIn(90)).toBe(120);
    expect(drawsIn(100)).toBe(120);
  });

  it('halves draws at 120 and 144 Hz, and thirds them at 240 Hz', () => {
    expect(drawsIn(120)).toBe(60);
    expect(drawsIn(144)).toBe(60);
    expect(drawsIn(240)).toBe(40);
  });

  it('falls back when document.timeline.currentTime is null or undefined', () => {
    expect(frameTime(null, 42)).toBe(42);
    expect(frameTime(undefined, 99)).toBe(99);
    expect(frameTime(NaN, 12)).toBe(12);
    expect(frameTime(16.67, 999)).toBe(16.67);
    expect(frameTime(0, 999)).toBe(0);
  });
});
