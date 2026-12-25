import {
  BLANK,
  donePage,
  firstPrimes,
  NewCard,
  partOf,
  PILE,
  TAPS,
  tapsBefore,
  visitAt,
  WARM_UP,
} from './minute.desk';

const pageAfter = (cards: readonly NewCard[]) => cards.reduce(donePage, BLANK);
const visit = (count: number) => Array.from({ length: count }, (_, n) => visitAt(n));

describe('un minuto: la mesa', () => {
  it('la página cambia con cada tarjeta hecha, y la palabra queda a medias antes de la enorme', () => {
    expect(pageAfter(visit(WARM_UP))).toEqual({ ...BLANK, likes: 1, typed: 'hol' });
  });

  it('al vaciar la fila se lee lo que escribieron mientras nadie contestaba', () => {
    expect(pageAfter(visit(WARM_UP + PILE)).typed).toBe('hola??');
    expect(pageAfter(visit(30)).typed).toBe('hola?? :)');
  });

  it('después de la última letra, solo llegan corazones', () => {
    expect(visitAt(500)).toEqual({ kind: 'heart' });
  });

  it('la cuenta la escribe quien la hizo: vos, con tus toques, o la respuesta que volvió', () => {
    const asked = { ...BLANK, asked: true };
    expect(donePage(asked, { kind: 'huge' })).toEqual({ ...BLANK, total: TAPS });
    expect(donePage(asked, { kind: 'answer', total: 412034 }).total).toBe(412034);
  });

  it('un toque donde no hay nada no cambia la página', () => {
    expect(donePage(BLANK, { kind: 'poke' })).toBe(BLANK);
    expect(partOf({ kind: 'poke' })).toBeNull();
  });

  it('cada tarjeta vuelve a la parte de la página de donde salió', () => {
    expect(partOf({ kind: 'heart' })).toBe('heart');
    expect(partOf(visitAt(1))).toBe('field');
    expect(partOf({ kind: 'answer', total: 1 })).toBe('count');
  });

  it('un primo por toque', () => {
    expect(firstPrimes(TAPS)).toEqual([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43]);
  });

  it('la fila se llena antes de que la enorme se termine', () => {
    const when = Array.from({ length: PILE }, (_, n) => tapsBefore(n));
    expect(when).toEqual([...when].sort((a, b) => a - b));
    expect(when.at(-1)).toBeLessThan(TAPS);
  });
});
