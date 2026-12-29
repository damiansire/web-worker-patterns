import {
  beats,
  EMPTY_SAVE,
  hasPath,
  isEmpty,
  parseSave,
  SaveShape,
  serializeSave,
  withFreeze,
  withLearned,
  withLesson,
  withMark,
  withPath,
  withRound,
  withStar,
  withTold,
  withTouch,
  withVisit,
} from './story.save';

const SHAPE: SaveShape = {
  paths: { prologo: ['main', 'worker'], 'conoce-a-main': ['seen'] },
  stars: ['saw', 'fixed', 'knows'],
  challenges: ['prologo', '01-setinterval-counter'],
  lessons: ['03-basic-communication'],
  places: ['conoce-a-main', 'prologo', '01-setinterval-counter', '03-basic-communication'],
};

describe('story save', () => {
  it('registra caminos y estrellas sin tocar el valor anterior ni repetir', () => {
    const one = withPath(EMPTY_SAVE, 'prologo', 'main');
    expect(EMPTY_SAVE.paths).toEqual({});
    expect(hasPath(one, 'prologo', 'main')).toBe(true);
    expect(hasPath(one, 'prologo', 'worker')).toBe(false);
    expect(withPath(one, 'prologo', 'main')).toBe(one);

    const two = withStar(one, 'prologo', 'saw');
    expect(two.stars).toEqual({ prologo: ['saw'] });
    expect(withStar(two, 'prologo', 'saw')).toBe(two);
    expect(withStar(two, 'prologo', 'knows').stars).toEqual({ prologo: ['saw', 'knows'] });
    expect(isEmpty(EMPTY_SAVE)).toBe(true);
    expect(isEmpty(two)).toBe(false);
  });

  it('lo guardado se lee igual', () => {
    const save = withStar(
      withPath(withPath(EMPTY_SAVE, 'prologo', 'worker'), 'conoce-a-main', 'seen'),
      '01-setinterval-counter',
      'knows',
    );
    expect(parseSave(serializeSave(save), SHAPE)).toEqual(save);
  });

  it('uno de antes de que las estrellas tuvieran nombre lo dice, aunque sea vacío', () => {
    const stars = (saved: object) =>
      parseSave(JSON.stringify({ version: 1, ...saved }), SHAPE).stars;
    expect(stars({ challenges: ['prologo'] })).toBeNull();
    expect(stars({ stars: ['prologo'] })).toBeNull();
    expect(stars({ stars: {} })).toEqual({});
    expect(stars({ stars: { prologo: ['knows', 'otra', 'saw'], otro: ['saw'] } })).toEqual({
      prologo: ['saw', 'knows'],
    });
    expect(isEmpty(parseSave('{"version":1,"stars":{"prologo":[]}}', SHAPE))).toBe(true);
  });

  it('un guardado roto, viejo o vacío arranca de cero sin tirar', () => {
    for (const raw of [null, '', '{', '[]', '"x"', '{"version":0,"paths":{}}', 'null']) {
      expect(parseSave(raw, SHAPE)).toEqual(EMPTY_SAVE);
    }
  });

  it('descarta lo que no reconoce y conserva el resto', () => {
    const raw = JSON.stringify({
      version: 1,
      paths: {
        prologo: ['worker', 'atajo', 'worker'],
        'nivel-que-no-existe': ['main'],
        'conoce-a-main': 'seen',
      },
      challenges: ['prologo', 'otro', 7],
      visited: ['prologo', 'otro'],
      at: 'otro',
      learned: 9,
      told: ['enough', 'finale'],
      tally: { touches: 3.4, freezes: -2, frozenMs: 'mucho' },
    });
    expect(parseSave(raw, SHAPE)).toEqual({
      ...EMPTY_SAVE,
      stars: null,
      paths: { prologo: ['worker'] },
      challenges: ['prologo'],
      visited: ['prologo'],
      told: ['enough'],
      tally: { touches: 3, freezes: 0, frozenMs: 0 },
    });
  });

  it('una lección se marca una vez, y un guardado de antes se lee sin perder lo jugado', () => {
    const one = withLesson(EMPTY_SAVE, '03-basic-communication');
    expect(withLesson(one, '03-basic-communication')).toBe(one);
    expect(isEmpty(one)).toBe(false);
    expect(parseSave(serializeSave(one), SHAPE)).toEqual(one);

    const before = JSON.stringify({ version: 1, paths: {}, challenges: ['prologo'] });
    expect(parseSave(before, SHAPE)).toEqual({
      ...EMPTY_SAVE,
      stars: null,
      challenges: ['prologo'],
    });
  });

  it('se acuerda de dónde se estaba y de lo último que se terminó', () => {
    const there = withVisit(withVisit(EMPTY_SAVE, 'prologo'), '01-setinterval-counter');
    expect(there.at).toBe('01-setinterval-counter');
    expect(there.visited).toEqual(['prologo', '01-setinterval-counter']);
    expect(withVisit(there, '01-setinterval-counter')).toBe(there);
    // Opening something again moves you there, and it's still a single visit.
    expect(withVisit(there, 'prologo')).toMatchObject({ at: 'prologo', visited: there.visited });
    expect(isEmpty(there)).toBe(false);

    const learned = withLearned(there, 'prologo');
    expect(withLearned(learned, 'prologo')).toBe(learned);
    expect(parseSave(serializeSave(learned), SHAPE)).toEqual(learned);
  });

  it('cuenta los toques y las trabas de verdad, y tocar a main no es haber jugado', () => {
    const touched = withTouch(withTouch(EMPTY_SAVE));
    expect(isEmpty(touched)).toBe(true);
    const frozen = withFreeze(withFreeze(touched, 1200.4), 800);
    expect(frozen.tally).toEqual({ touches: 2, freezes: 2, frozenMs: 2000 });
    expect(withFreeze(frozen, 0)).toBe(frozen);
    expect(withFreeze(frozen, NaN)).toBe(frozen);
    expect(parseSave(serializeSave(frozen), SHAPE)).toEqual(frozen);
  });

  it('cómo salió un nivel queda escrito al lado de cuántas veces se jugó', () => {
    const once = withMark(EMPTY_SAVE, 'prologo', 2400);
    expect(once.marks).toEqual({ prologo: { last: 2400, goes: 1 } });
    const twice = withMark(once, 'prologo', 0);
    expect(twice.marks).toEqual({ prologo: { last: 0, goes: 2 } });
    expect(parseSave(serializeSave(twice), SHAPE)).toEqual(twice);
    // Whoever had it done before these were written down has played it at least once.
    expect(withMark(EMPTY_SAVE, 'prologo', 0, 1).marks['prologo'].goes).toBe(2);
    expect(withMark(once, 'prologo', 0, 1).marks['prologo'].goes).toBe(2);
  });

  it('una marca rota no se lee, y una partida de antes no tiene ninguna', () => {
    const marks = (value: unknown) =>
      parseSave(JSON.stringify({ version: 1, challenges: [], marks: value }), SHAPE).marks;
    expect(marks(undefined)).toEqual({});
    expect(marks(['prologo'])).toEqual({});
    expect(marks({ prologo: 7, otro: { last: 1, goes: 1 } })).toEqual({});
    for (const broken of [
      { last: -1, goes: 1 },
      { last: 'x', goes: 1 },
      { last: 3 },
      { goes: 2 },
    ]) {
      expect(marks({ prologo: broken })).toEqual({});
    }
    expect(marks({ prologo: { last: 3, goes: 0 } })).toEqual({});
    expect(marks({ prologo: { last: 1234.5, goes: 2, more: 1 } })).toEqual({
      prologo: { last: 1234.5, goes: 2 },
    });
  });

  it('de las vueltas queda la mejor: más cajas en su lugar o, con las mismas, menos tiempo trabada', () => {
    const first = withRound(EMPTY_SAVE, { well: 4, stuckMs: 3200 });
    expect(withRound(first, { well: 3, stuckMs: 0 })).toBe(first);
    expect(withRound(first, { well: 4, stuckMs: 1600 }).best).toEqual({ well: 4, stuckMs: 1600 });
    expect(withRound(first, { well: 6, stuckMs: 9000 }).best?.well).toBe(6);
    // As long as the other one, give or take what a computer takes.
    expect(beats({ well: 4, stuckMs: 3000 }, { well: 4, stuckMs: 3200 })).toBe(false);
    expect(parseSave(serializeSave(first), SHAPE)).toEqual(first);
    for (const best of [null, 7, { well: 4 }, { well: -1, stuckMs: 0 }]) {
      expect(parseSave(JSON.stringify({ version: 1, best }), SHAPE).best).toBeNull();
    }
  });

  it('lo que ya se festejó queda dicho', () => {
    const told = withTold(EMPTY_SAVE, 'enough');
    expect(withTold(told, 'enough')).toBe(told);
    expect(parseSave(serializeSave(told), SHAPE).told).toEqual(['enough']);
  });
});
