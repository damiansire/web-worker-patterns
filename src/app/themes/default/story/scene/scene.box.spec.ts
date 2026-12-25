import { Box, boxSize, drawAnswer, drawBox, fitWords } from './scene.box';

const group = () => document.createElementNS('http://www.w3.org/2000/svg', 'g');
const PRINT = { old: 'data:old', fixed: 'data:fixed' };
const PHOTO_BOX: Box = { words: [], print: PRINT };
const HEAVY: Box = { tiles: ['1', '2'], words: ['trabajo', 'largo'] };
const images = (g: SVGElement) =>
  [...g.querySelectorAll('image')].map((image) => image.getAttribute('href'));

describe('scene box', () => {
  it('las palabras entran a lo ancho, y una palabra corta no crece sin límite', () => {
    expect(fitWords(['10'], 100, 30)).toBe(30);
    const size = fitWords(['trabajo largo'], 130, 26);
    expect(size).toBeLessThan(26);
    expect('trabajo largo'.length * size * 0.6).toBeLessThanOrEqual(130);
  });

  it('dice qué lleva adentro, y al cambiar de trabajo no queda nada del anterior', () => {
    const g = group();
    drawBox(g, HEAVY);
    expect(g.textContent).toBe('12trabajolargo');
    drawBox(g, { words: ['10'], small: true });
    expect(g.textContent).toBe('10');
  });

  it('la de una foto la muestra gastada, encima de cómo va a quedar, y no dice nada', () => {
    const g = group();
    drawBox(g, PHOTO_BOX);
    expect(images(g)).toEqual([PRINT.fixed, PRINT.old]);
    expect(g.querySelectorAll('.jh-print-old')).toHaveLength(1);
    expect(g.textContent).toBe('');
    drawBox(g, HEAVY);
    expect(images(g)).toEqual([]);
  });

  it('con dos fotos, las dos vienen gastadas, y vuelven juntas y arregladas', () => {
    const g = group();
    const second = { old: 'data:old2', fixed: 'data:fixed2' };
    drawBox(g, { ...PHOTO_BOX, second });
    expect(images(g)).toEqual([PRINT.fixed, PRINT.old, second.fixed, second.old]);
    expect(g.querySelectorAll('.jh-print-old')).toHaveLength(2);
    drawAnswer(g, { print: PRINT, second });
    expect(images(g)).toEqual([PRINT.fixed, second.fixed]);
  });

  it('lo que dio un trabajo es un número, la foto arreglada o cómo empieza una lista', () => {
    const g = group();
    drawAnswer(g, '1.500 estrellas');
    expect([...g.querySelectorAll('text')].map((t) => t.textContent)).toEqual([
      '1.500',
      'estrellas',
    ]);
    drawAnswer(g, { print: PRINT });
    expect(images(g)).toEqual([PRINT.fixed]);
    expect(g.textContent).toBe('');
    drawAnswer(g, { list: ['Acosta', 'Álvarez'] });
    expect(images(g)).toEqual([]);
    expect(g.textContent).toBe('AcostaÁlvarez');
  });

  it('una caja más grande crece entera, con lo que dice', () => {
    const big = { ...HEAVY, size: 1.5 };
    expect(boxSize(big).w).toBe(boxSize(HEAVY).w * 1.5);
    expect(boxSize(big).h).toBe(boxSize(HEAVY).h * 1.5);
    const g = group();
    drawBox(g, big);
    expect(g.firstElementChild?.getAttribute('transform')).toBe('scale(1.5)');
    expect(g.textContent).toBe('12trabajolargo');
  });

  it('una cerrada lleva candado, y lo que dice queda arriba de él', () => {
    const g = group();
    drawBox(g, { words: ['ordenar', 'la lista'] });
    expect(g.querySelector('.jh-lock')).toBe(null);
    drawBox(g, { words: ['ordenar', 'la lista'], locked: true });
    expect(g.querySelector('.jh-lock')).not.toBe(null);
    const last = [...g.querySelectorAll('text')].at(-1)!;
    expect(Number(last.getAttribute('y'))).toBeLessThan(-52); // the top of its loop
  });

  it('un trabajo corto viene en una caja más chica', () => {
    const small = boxSize({ words: ['10'], small: true });
    expect(small.w).toBeLessThan(boxSize(HEAVY).w);
    expect(small.h).toBeLessThan(boxSize(HEAVY).h);
  });
});
