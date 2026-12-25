import {
  arrive,
  burst,
  clear,
  Desk,
  EMPTY_DESK,
  finish,
  keyCard,
  NewCard,
  paceFor,
  take,
  waitingLine,
} from './intro.desk';

const with_ = (...cards: NewCard[]): Desk => cards.reduce(arrive, EMPTY_DESK);
const doOne = (desk: Desk) => finish(take(desk));

describe('la bandeja de main', () => {
  it('lo que llega espera en orden, y main toma la primera', () => {
    const desk = with_({ kind: 'heart' }, { kind: 'key', label: 'a', text: 'a' });
    expect(desk.tray.map((card) => card.id)).toEqual([1, 2]);
    const taken = take(desk);
    expect(taken.doing?.id).toBe(1);
    expect(taken.tray.map((card) => card.id)).toEqual([2]);
  });

  it('hace una cosa por vez: con algo en las manos no toma otra', () => {
    const taken = take(with_({ kind: 'heart' }, { kind: 'heart' }));
    expect(take(taken)).toBe(taken);
    expect(take(finish(taken)).doing?.id).toBe(2);
    expect(take(EMPTY_DESK)).toBe(EMPTY_DESK);
  });

  it('la página cambia recién cuando main termina la tarjeta', () => {
    const desk = with_({ kind: 'heart' });
    expect(desk.likes).toBe(0);
    expect(take(desk).likes).toBe(0);
    expect(doOne(desk).likes).toBe(1);
    expect(doOne(desk).done).toBe(1);
    expect(finish(EMPTY_DESK)).toBe(EMPTY_DESK);
  });

  it('un toque a main también espera, y no cambia la página', () => {
    const after = doOne(with_({ kind: 'poke' }));
    expect(after).toMatchObject({ likes: 0, typed: '', done: 1 });
  });

  it('al ir a otro paso, lo que hiciste queda y lo que esperaba se va', () => {
    const desk = clear(take(arrive(doOne(with_({ kind: 'heart' })), { kind: 'heart' })));
    expect(desk).toMatchObject({ likes: 1, tray: [], doing: null });
  });

  it('cinco juntas: una palabra y un corazón, y sale bien porque van en orden', () => {
    let desk = with_(...burst(''));
    expect(desk.tray).toHaveLength(5);
    const seen: string[] = [];
    while (desk.tray.length) {
      desk = doOne(desk);
      seen.push(desk.typed);
    }
    expect(seen).toEqual(['h', 'ho', 'hol', 'hola', 'hola']);
    expect(desk.likes).toBe(1);
    expect(burst('chau').at(-2)?.text).toBe('chau hola');
    expect(burst('chau ').at(-2)?.text).toBe('chau hola');
  });

  it('cada cambio del campo es una tarjeta: letras, espacios, borrar y pegar', () => {
    const label = (before: string, after: string) => keyCard(before, after).label;
    expect(keyCard('ho', 'hol')).toEqual({ kind: 'key', label: 'l', text: 'hol' });
    expect(label('hla', 'hola')).toBe('o');
    expect(label('hola', 'hola ')).toBe('␣');
    expect(label('hola', 'hol')).toBe('⌫');
    expect(label('hola', '')).toBe('⌫');
    expect(label('', 'hola')).toBe('abc');
    expect(label('a', 'aa')).toBe('a');
    expect(label('', '¡')).toBe('¡');
  });

  it('la primera va despacio y una fila larga, más rápido', () => {
    const pace = (done: number, waiting: number, late = false) => {
      const tray = Array.from({ length: waiting }, (_, id) => ({ id, kind: 'heart' as const }));
      return paceFor({ done, tray }, late);
    };
    expect(pace(0, 1)).toBeGreaterThan(2);
    expect(pace(1, 1)).toBe(1);
    expect(pace(1, 5)).toBeGreaterThan(0.7);
    // Nobody waits long for theirs, however many times they touched.
    const whole = (many: number, late: boolean) =>
      Array.from({ length: many }, (_, i) => pace(1, many - i, late)).reduce((a, b) => a + b);
    expect(whole(15, false)).toBeLessThan(7);
    expect(whole(15, true)).toBeLessThan(4.5);
    expect(whole(40, true)).toBeLessThan(7);
  });

  it('cuenta cuántos esperan', () => {
    expect(waitingLine(1)).toBe('Tu toque espera en la bandeja.');
    expect(waitingLine(3)).toBe('Ya son 3 los que esperan en la bandeja.');
  });
});
