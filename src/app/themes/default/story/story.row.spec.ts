import { createTapRow } from './story.row';

describe('una fila de toques', () => {
  /** Taps at these moments, all on the same spot. */
  const tapping = (...times: number[]) => {
    const row = createTapRow();
    for (const timeStamp of times) row.tap({ timeStamp, clientX: 100, clientY: 500 });
    return row;
  };

  it('el que venía apretando no aprieta lo que aparece debajo del dedo', () => {
    expect(tapping(0, 200, 400, 600, 800).isFor(700)).toBe(false);
  });

  it('quien llega de otro lado lo aprieta apenas aparece', () => {
    const row = tapping(0, 200, 400);
    row.tap({ timeStamp: 720, clientX: 100, clientY: 560 });
    expect(row.isFor(700)).toBe(true);
  });

  it('un dedo que tiembla sigue en el mismo lugar', () => {
    const row = tapping(0, 200);
    row.tap({ timeStamp: 400, clientX: 112, clientY: 491 });
    expect(row.isFor(300)).toBe(false);
  });

  it('quien paró, lo vio y vuelve a tocar, lo aprieta', () => {
    expect(tapping(0, 200, 1000).isFor(700)).toBe(true);
    expect(tapping(5000).isFor(700)).toBe(true);
  });
});
