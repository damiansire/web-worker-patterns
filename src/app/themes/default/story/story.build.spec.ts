import { PAGE_CODE, WORKER_CODE } from '../../../core/domain/workers/first-worker';
import * as build from './story.build';
import { dealStrips, isNext, rowsOf, STRIPS } from './story.build';
import { seeded } from './scene/scene.physics';

const randomFrom = (seed: number) => () => seeded(seed++);

describe('armá tu primer worker', () => {
  it('las tiras son pedazos del código que después se muestra entero, cada una en su archivo', () => {
    for (const { file, code } of STRIPS) {
      const [visible] = code.split('{…}');
      expect(file === 'page' ? PAGE_CODE : WORKER_CODE).toContain(visible);
    }
  });

  it('vienen desordenadas: ninguna está donde va', () => {
    for (let seed = 1; seed < 200; seed += 7) {
      const deal = dealStrips(randomFrom(seed));
      expect(new Set(deal).size).toBe(STRIPS.length);
      deal.forEach((strip, i) => expect(strip).not.toBe(STRIPS[i]));
    }
  });

  it('siempre hay una que va ahora, y es una sola', () => {
    for (let placed = 0; placed < STRIPS.length; placed++) {
      expect(STRIPS.filter((strip) => isNext(strip, placed))).toEqual([STRIPS[placed]]);
    }
  });

  it('las puestas suben, en orden, y las otras quedan como estaban', () => {
    const deal = dealStrips(randomFrom(3));
    expect(rowsOf(deal, 0)).toEqual(deal);
    expect(rowsOf(deal, STRIPS.length)).toEqual(STRIPS);
    const rows = rowsOf(deal, 2);
    expect(rows.slice(0, 2)).toEqual(STRIPS.slice(0, 2));
    expect(rows.slice(2)).toEqual(deal.filter((strip) => !STRIPS.slice(0, 2).includes(strip)));
  });

  it('main festeja una sola vez: cuando no falta ninguna', () => {
    expect(STRIPS.map(({ face }) => face === 'glad')).toEqual([false, false, false, false, true]);
    // The other times something is missing, and he doesn't look as if nothing had happened.
    STRIPS.slice(0, -1).forEach(({ face }) => expect(face).not.toBe('sit'));
  });

  it('main dice algo en cada caso, en no más de doce palabras', () => {
    STRIPS.slice(1).forEach(({ early }) => expect(early).not.toBe(''));
    STRIPS.slice(0, -1).forEach(({ then }) => expect(then).not.toBe(''));
    const lines = [
      ...STRIPS.flatMap(({ then, early }) => [then, early]),
      ...Object.values(build).filter((value) => typeof value === 'string'),
    ];
    for (const line of lines) expect(line.split(/\s+/).length).toBeLessThanOrEqual(12);
  });
});
