import { CONTENT, MAIN_AT } from './scene/scene.art';
import { afterTug, frameFor, greeting, homeSpot, tugFor, Visitor } from './story.home';
import { LEVELS } from './story.levels';

const words = (text: string) => text.split(/\s+/).length;
const visitor = (extra: Partial<Visitor> = {}): Visitor => ({
  started: true,
  greeted: false,
  next: { title: 'Tic, tac', half: true },
  enough: false,
  lastIdea: null,
  ...extra,
});

describe('what main says at the home', () => {
  it('answers what the page has just said about him, to whoever is new', () => {
    expect(greeting(visitor({ started: false, next: null }))).toEqual([
      '¿Yo? Mientras nadie tire de\nesa soga, todo tranquilo.',
    ]);
  });

  it('says nothing to whoever is new that has to be known before', () => {
    const all = [
      ...greeting(visitor({ started: false })),
      ...[0, 3].flatMap((n) => [1, 2].flatMap((t) => afterTug(n, t, tugFor(9000, t)))),
    ];
    for (const line of all) expect(line).not.toMatch(/javascript|código|worker|hilo/i);
  });

  it('remembers where they were and the last idea', () => {
    expect(greeting(visitor({ lastIdea: 'lo pesado, a un worker, y yo te atiendo' }))).toEqual([
      '¡Volviste! Íbamos por «Tic, tac».',
      'Acordate: lo pesado, a un worker, y yo te atiendo.',
    ]);
    const done = visitor({ greeted: true, next: { title: '¡Cortá!', half: false } });
    expect(greeting(done)).toEqual(['Ahora viene «¡Cortá!».']);
  });

  it('says it when they can stop, and when there is nothing left', () => {
    expect(greeting(visitor({ enough: true }))[0]).toBe('Ya podés usar un worker en tu página.');
    expect(greeting(visitor({ next: null }))).toHaveLength(1);
  });

  it('never says more than twelve words at a time', () => {
    const all = [
      ...greeting(visitor({ started: false })),
      ...greeting(visitor({ enough: true })),
      ...greeting(visitor({ next: null })),
      ...LEVELS.flatMap((l) =>
        greeting(visitor({ next: { title: l.title, half: true }, lastIdea: l.idea })),
      ),
      ...[0, 1, 12].flatMap((n) => [1, 2].flatMap((t) => afterTug(n, t, tugFor(9000, t)))),
    ];
    for (const line of all) expect(words(line), line).toBeLessThanOrEqual(12);
  });
});

describe('the rope', () => {
  it('drops one single box the first time, however long it was held', () => {
    expect(tugFor(0, 0)).toEqual({ size: 1, ms: 1200 });
    expect(tugFor(5000, 0)).toEqual({ size: 1, ms: 1200 });
  });

  it('drops a bigger one the longer it is held, up to two and a half seconds', () => {
    expect(tugFor(100, 1)).toEqual({ size: 1, ms: 1200 });
    const some = tugFor(1000, 1);
    expect(some.size).toBeCloseTo(1.25);
    expect(some.ms).toBeCloseTo(1800);
    expect(tugFor(60_000, 3)).toEqual({ size: 1.5, ms: 2400 });
  });

  it('first tells them their touches arrived late, and then what it was', () => {
    expect(afterTug(3, 1, tugFor(0, 0))).toEqual([
      'Tocaste 3 veces. Recién ahora me entero.',
      'Bueno, sí: con algo tan pesado\nencima, no puedo atenderte.',
    ]);
    expect(afterTug(0, 2, tugFor(2000, 1))).toEqual([
      'Cuanto más pesada la caja,\nmás tardo en contestarte.',
    ]);
  });
});

describe('where main stands', () => {
  /** The same sum the scene does with what it is told to leave free. */
  const seen = (w: number, h: number, spot: ReturnType<typeof homeSpot>) => {
    const f = frameFor(w, h, spot);
    const x = CONTENT.x - f.wallLeft!;
    const wide = CONTENT.w + f.wallLeft! + f.wallRight!;
    const k = Math.min(w / wide, (h - f.top - f.bottom) / CONTENT.h);
    return { k, x: (MAIN_AT.x - x) * k, y: f.top + (MAIN_AT.y - CONTENT.y) * k };
  };

  it('is exactly there, at any size', () => {
    for (const [w, h] of [
      [1300, 850],
      [2900, 1330],
      [790, 700],
      [370, 765],
      [344, 600],
    ]) {
      const spot = homeSpot(w, h, 240, 120);
      const got = seen(w, h, spot);
      expect(got.k).toBeCloseTo(spot.k);
      expect(got.x).toBeCloseTo(spot.x);
      expect(got.y).toBeCloseTo(spot.y);
    }
  });

  /** Half of the sign of the rope, that never has letters too small to read. */
  const sign = (k: number) => Math.max(70 * k, 55);

  it('leaves room for the rope on his right, and upright for what goes above and below', () => {
    for (const [w, h] of [
      [720, 700],
      [616, 286],
      [374, 774],
      [304, 498],
    ]) {
      const { k, x, rope } = homeSpot(w, h, 200, 110);
      expect(rope - x).toBeGreaterThanOrEqual(192 * k - 0.01);
      expect(w - rope).toBeGreaterThanOrEqual(sign(k));
      // Upright it goes over him: not even on a small phone does it hang over his crown.
      if (h > w) expect(rope - sign(k) - x).toBeGreaterThanOrEqual(100 * k + 18);
    }
    const phone = homeSpot(370, 765, 250, 130);
    expect(phone.y).toBeLessThan(765 - 130);
    expect(phone.k).toBeGreaterThan(0.7);
  });

  it('is in the middle with the page and the rope: the rest of a very wide screen is air', () => {
    for (const [w, h] of [
      [3372, 1267],
      [1639, 797],
      [1256, 644],
      [1000, 696],
      [820, 322],
      [616, 286],
    ]) {
      const { k, x, left, page, rope } = homeSpot(w, h, 0, 0);
      expect(left).toBeGreaterThanOrEqual(14);
      expect(Math.abs(left - (w - rope - sign(k)))).toBeLessThan(2);
      // Next to him, and not over him.
      expect(x - left - page).toBeCloseTo(128 * k);
    }
    expect(homeSpot(3372, 1267, 0, 0).left).toBeGreaterThan(3372 / 7);
  });

  it('has a page with room for its title in one line, unless the window is almost a square', () => {
    /** The title is as big as a twelfth of its page. */
    const letters = (w: number, h: number) => homeSpot(w, h, 0, 0).page * 0.082;
    expect(letters(3372, 1267)).toBeGreaterThan(110);
    expect(letters(1639, 797)).toBeGreaterThan(70);
    expect(letters(1256, 644)).toBeGreaterThan(56);
    expect(letters(820, 322)).toBeGreaterThan(36);
  });
});
