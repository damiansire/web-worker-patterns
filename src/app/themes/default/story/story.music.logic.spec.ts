import { describe, expect, it } from 'vitest';
import {
  drumBar,
  LOOP_STEPS,
  midiToHz,
  notesAt,
  resume,
  STEP_S,
  stepsMissed,
} from './story.music.logic';

const voices = (step: number, mood: Parameters<typeof notesAt>[1]) =>
  notesAt(step, mood).map((n) => n.voice);

describe('música de los niveles', () => {
  it('la4 es 440 Hz y una octava duplica', () => {
    expect(midiToHz(69)).toBe(440);
    expect(midiToHz(81)).toBeCloseTo(880);
  });

  it('el worker solo suena cuando un worker trabaja (dos hilos, dos voces)', () => {
    for (let s = 0; s < LOOP_STEPS; s++) {
      expect(voices(s, 'main')).not.toContain('worker');
      expect(voices(s, 'worker')).toContain('worker');
    }
  });

  it('main sigue con su melodía y su bajo aunque el worker se sume', () => {
    for (let s = 0; s < LOOP_STEPS; s++) {
      const solo = notesAt(s, 'main');
      const both = notesAt(s, 'worker').filter((n) => n.voice !== 'worker');
      expect(both).toEqual(solo);
    }
  });

  it('todo está en Do mayor (sin notas que choquen)', () => {
    const scale = new Set([0, 2, 4, 5, 7, 9, 11]);
    for (let s = 0; s < LOOP_STEPS; s++) {
      for (const n of notesAt(s, 'won')) {
        if (n.voice !== 'shaker') expect(scale.has(n.midi % 12), `paso ${s}`).toBe(true);
      }
    }
  });

  it('el bajo marca cada negra y la vuelta se repite', () => {
    for (let s = 0; s < LOOP_STEPS; s += 4) expect(voices(s, 'main')).toContain('bass');
    expect(notesAt(LOOP_STEPS + 5, 'worker')).toEqual(notesAt(5, 'worker'));
  });

  it('la campanita es solo del festejo, al empezar cada compás', () => {
    const bells = (mood: 'main' | 'won') =>
      Array.from({ length: LOOP_STEPS }, (_, s) => s).filter((s) =>
        voices(s, mood).includes('bell'),
      );
    expect(bells('main')).toEqual([]);
    expect(bells('won')).toEqual([0, 16, 32, 48, 64, 80, 96, 112]);
  });

  it('después de un congelamiento salta a ahora en vez de amontonar notas', () => {
    expect(resume(10, 12)).toBe(12.05);
    expect(resume(12.1, 12)).toBe(12.1);
  });

  it('con un tambor que no paró, main se saltea lo que se perdió y vuelve en un golpe', () => {
    expect(stepsMissed(12.1, 12)).toBe(0);
    // The three times main can be away: 1.2, 1.6 and 2.2 s.
    for (const away of [1.2, 1.6, 2.2]) {
      const missed = stepsMissed(10, 10 + away);
      expect(missed % 4).toBe(0);
      const late = missed * STEP_S - away;
      expect(late).toBeGreaterThanOrEqual(0.05);
      expect(late).toBeLessThan(0.05 + STEP_S * 4);
    }
  });

  it('el tambor es un compás entero, que se repite sin un salto', () => {
    const bar = drumBar(48_000);
    expect(bar.length / 48_000).toBeCloseTo(16 * STEP_S, 4);
    const loudest = (from: number, to: number) =>
      Math.max(...bar.slice(from * STEP_S * 48_000, to * STEP_S * 48_000).map(Math.abs));
    expect(loudest(0, 2)).toBeGreaterThan(0.4); // the first stroke
    expect(loudest(3, 4)).toBeLessThan(0.01); // and between two of them, nothing
    const loudestOfAll = bar.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
    expect(loudestOfAll).toBeLessThanOrEqual(1);
    // From its end to its start there is no more of a jump than anywhere else in it.
    const steepest = bar.reduce((max, v, i) => Math.max(max, Math.abs(v - (bar[i - 1] ?? v))), 0);
    expect(Math.abs(bar[0] - bar.at(-1)!)).toBeLessThanOrEqual(steepest);
  });
});
