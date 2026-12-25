import { boxSize, drawBox, fitWords, PRIMES_BOX } from './scene.box';

const group = () => document.createElementNS('http://www.w3.org/2000/svg', 'g');

describe('scene box', () => {
  it('las palabras entran a lo ancho, y una palabra corta no crece sin límite', () => {
    expect(fitWords(['10'], 100, 30)).toBe(30);
    const size = fitWords(['trabajo largo'], 130, 26);
    expect(size).toBeLessThan(26);
    expect('trabajo largo'.length * size * 0.6).toBeLessThanOrEqual(130);
  });

  it('dice qué lleva adentro, y al cambiar de trabajo no queda nada del anterior', () => {
    const g = group();
    drawBox(g, PRIMES_BOX);
    expect(g.textContent).toBe('235contarprimos');
    drawBox(g, { words: ['10'], small: true });
    expect(g.textContent).toBe('10');
  });

  it('una caja más grande crece entera, con lo que dice', () => {
    const big = { ...PRIMES_BOX, size: 1.5 };
    expect(boxSize(big).w).toBe(boxSize(PRIMES_BOX).w * 1.5);
    expect(boxSize(big).h).toBe(boxSize(PRIMES_BOX).h * 1.5);
    const g = group();
    drawBox(g, big);
    expect(g.firstElementChild?.getAttribute('transform')).toBe('scale(1.5)');
    expect(g.textContent).toBe('235contarprimos');
  });

  it('una cerrada lleva candado, y lo que dice queda arriba de él', () => {
    const g = group();
    drawBox(g, { words: ['contar', 'primos'] });
    expect(g.querySelector('.jh-lock')).toBe(null);
    drawBox(g, { words: ['contar', 'primos'], locked: true });
    expect(g.querySelector('.jh-lock')).not.toBe(null);
    const last = [...g.querySelectorAll('text')].at(-1)!;
    expect(Number(last.getAttribute('y'))).toBeLessThan(-52); // the top of its loop
  });

  it('un trabajo corto viene en una caja más chica', () => {
    const small = boxSize({ words: ['10'], small: true });
    expect(small.w).toBeLessThan(boxSize(PRIMES_BOX).w);
    expect(small.h).toBeLessThan(boxSize(PRIMES_BOX).h);
  });
});
