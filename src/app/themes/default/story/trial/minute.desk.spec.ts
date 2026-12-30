import {
  BLANK,
  donePage,
  key,
  lastTyped,
  NewCard,
  partOf,
  PHOTOS,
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

  it('una foto se ve arreglada recién cuando alguien la pone: la tuya, o la que volvió', () => {
    const asked = { ...BLANK, asked: true };
    const [mine, back] = PHOTOS;
    const one = donePage(asked, { kind: 'huge', picture: mine });
    expect(one).toEqual({ ...BLANK, fixed: 1 });
    const two = donePage({ ...one, asked: true }, { kind: 'answer', picture: back });
    expect(two).toEqual({ ...BLANK, fixed: 2 });
  });

  it('hay una foto para cada uno: vos, la mano violeta y main', () => {
    expect(new Set(PHOTOS).size).toBe(3);
  });

  it('un toque donde no hay nada no cambia la página', () => {
    expect(donePage(BLANK, { kind: 'poke' })).toBe(BLANK);
    expect(partOf({ kind: 'poke' })).toBeNull();
  });

  it('cada tarjeta vuelve a la parte de la página de donde salió', () => {
    expect(partOf({ kind: 'heart' })).toBe('heart');
    expect(partOf(visitAt(1))).toBe('field');
    expect(partOf({ kind: 'answer' })).toBe('photo');
  });

  it('lo que escribís llega igual al campo, con sus espacios', () => {
    expect(pageAfter([...'eh, probando'].map(key)).typed).toBe('eh, probando');
  });

  it('del campo se ve el final de lo escrito, como en cualquier otro', () => {
    expect(lastTyped('hola?? :)')).toBe('hola?? :)');
    expect(lastTyped('hola?? :) y mucho más')).toBe('?? :) y mucho más'.slice(-16));
  });

  it('la fila se llena antes de que la enorme se termine', () => {
    const when = Array.from({ length: PILE }, (_, n) => tapsBefore(n));
    expect(when).toEqual([...when].sort((a, b) => a - b));
    expect(when.at(-1)).toBeLessThan(TAPS);
  });
});
