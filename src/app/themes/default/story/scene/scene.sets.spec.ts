import { describe, expect, it } from 'vitest';
import { labelScale } from './scene.sets';

describe('labelScale', () => {
  it('leaves the labels as they are when the drawing is big enough to read them', () => {
    expect(labelScale(1)).toBe(1);
    expect(labelScale(2.1)).toBe(1);
  });

  it('makes them grow on a phone, so that the letters never go under twelve px', () => {
    for (const k of [0.64, 0.55, 0.49, 0.475]) expect(20 * k * labelScale(k)).toBeGreaterThan(12);
  });

  it('stops where they would not fit on who they name', () => {
    expect(labelScale(0.2)).toBe(1.3);
  });
});
