import {
  EMPTY_SAVE,
  hasPath,
  isEmpty,
  parseSave,
  SaveShape,
  serializeSave,
  withChallenge,
  withFreeze,
  withLearned,
  withLesson,
  withPath,
  withTold,
  withTouch,
  withVisit,
} from './story.save';

const SHAPE: SaveShape = {
  paths: { prologo: ['main', 'worker'], 'conoce-a-main': ['seen'] },
  challenges: ['prologo', '01-setinterval-counter'],
  lessons: ['03-basic-communication'],
  places: ['conoce-a-main', 'prologo', '01-setinterval-counter', '03-basic-communication'],
};

describe('story save', () => {
  it('registra caminos y retos sin tocar el valor anterior ni repetir', () => {
    const one = withPath(EMPTY_SAVE, 'prologo', 'main');
    expect(EMPTY_SAVE.paths).toEqual({});
    expect(hasPath(one, 'prologo', 'main')).toBe(true);
    expect(hasPath(one, 'prologo', 'worker')).toBe(false);
    expect(withPath(one, 'prologo', 'main')).toBe(one);

    const two = withChallenge(one, 'prologo');
    expect(two.challenges).toEqual(['prologo']);
    expect(withChallenge(two, 'prologo')).toBe(two);
    expect(isEmpty(EMPTY_SAVE)).toBe(true);
    expect(isEmpty(two)).toBe(false);
  });

  it('lo guardado se lee igual', () => {
    const save = withChallenge(
      withPath(withPath(EMPTY_SAVE, 'prologo', 'worker'), 'conoce-a-main', 'seen'),
      '01-setinterval-counter',
    );
    expect(parseSave(serializeSave(save), SHAPE)).toEqual(save);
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
      told: ['finale', 'algo'],
      tally: { touches: 3.4, freezes: -2, frozenMs: 'mucho' },
    });
    expect(parseSave(raw, SHAPE)).toEqual({
      ...EMPTY_SAVE,
      paths: { prologo: ['worker'] },
      challenges: ['prologo'],
      visited: ['prologo'],
      told: ['finale'],
      tally: { touches: 3, freezes: 0, frozenMs: 0 },
    });
  });

  it('una lección se marca una vez, y un guardado de antes se lee sin perder lo jugado', () => {
    const one = withLesson(EMPTY_SAVE, '03-basic-communication');
    expect(withLesson(one, '03-basic-communication')).toBe(one);
    expect(isEmpty(one)).toBe(false);
    expect(parseSave(serializeSave(one), SHAPE)).toEqual(one);

    const before = JSON.stringify({ version: 1, paths: {}, challenges: ['prologo'] });
    expect(parseSave(before, SHAPE)).toEqual({ ...EMPTY_SAVE, challenges: ['prologo'] });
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

  it('lo que ya se festejó queda dicho', () => {
    const told = withTold(EMPTY_SAVE, 'finale');
    expect(withTold(told, 'finale')).toBe(told);
    expect(parseSave(serializeSave(told), SHAPE).told).toEqual(['finale']);
  });
});
