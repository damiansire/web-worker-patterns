import { finish, Keep, NEW_ROUND, Round, typeIn } from '../../../core/domain/search-round';
import * as lines from './lesson-lines';

const words = (text: string) => text.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;

/** Every combination of a set of facts: `{a: [true, false], b: [1, 2]}` gives four. */
function every<T extends object>(facts: { [K in keyof T]: readonly T[K][] }): T[] {
  return Object.entries(facts).reduce<object[]>(
    (all, [key, values]) =>
      all.flatMap((one) => (values as unknown[]).map((value) => ({ ...one, [key]: value }))),
    [{}],
  ) as T[];
}
const either = [false, true] as const;

/** A word of seven letters, typed with `pace` ms between them, to a worker that takes 500. */
function typedIn(keep: Keep, pace: number): Round {
  let round = NEW_ROUND;
  const work = (time: number) => {
    while (round.doing !== null && round.since + 500 <= time) {
      round = finish(round, ['naranja'], round.since + 500);
    }
  };
  for (let i = 0; i < 7; i++) {
    work(i * pace);
    round = typeIn(round, 'naranja'.slice(0, i + 1), i * pace, keep);
  }
  work(Infinity);
  return round;
}

/** Everything that can be said, lesson by lesson. */
const SAID: Record<string, lines.Line[]> = {
  lost: [lines.LOST],
  '03': every<Parameters<typeof lines.messageLine>[0]>({
    empty: either,
    failed: either,
    answered: either,
  }).map(lines.messageLine),
  '08': every<Parameters<typeof lines.sharedTabsLine>[0]>({
    drawn: either,
    others: [0, 1, 2],
    count: [0, 3],
    together: either,
  }).map(lines.sharedTabsLine),
  '05': every<Parameters<typeof lines.errorLine>[0]>({
    waiting: either,
    half: either,
    late: either,
    how: [null, 'done', 'failed', 'fired'],
    heavy: either,
    all: either,
  }).map(lines.errorLine),
  '06': every<Parameters<typeof lines.lifecycleLine>[0]>({
    status: ['idle', 'running', 'terminated', 'done'],
    births: [0, 1, 2],
  }).map(lines.lifecycleLine),
  '07': every<Parameters<typeof lines.transferLine>[0]>({
    copying: either,
    last: [
      null,
      'packed',
      'back',
      ...(['heap', 'box', 'photo', 'portrait'] as const).flatMap((what) => [
        { what, how: 'copy' as const },
        { what, how: 'give' as const },
      ]),
    ],
    copyMs: [15.2, 1500],
    photoMb: [16, 64],
    all: either,
    spare: either,
  }).map(lines.transferLine),
  '15': every<Parameters<typeof lines.cloneCostLine>[0]>({
    running: either,
    last: [null, { pieces: 1, ms: 2 }, { pieces: 1000, ms: 48.2 }],
    before: [null, { pieces: 1, ms: 2 }, { pieces: 200_000, ms: 1200 }],
  }).map(lines.cloneCostLine),
  '09': every<Parameters<typeof lines.limitsLine>[0]>({
    team: [0, 1, 32, 64],
    spots: [32],
    fit: [32],
    one: [null, 4200],
    all: [null, 300, 4100],
    twice: [null, 200, 4300],
  }).map(lines.limitsLine),
  '10': every<Parameters<typeof lines.poolLine>[0]>({
    running: [null, 'hand', 'line'],
    seen: either,
    free: [null, { worker: 3, none: false }, { worker: 1, none: true }],
    hand: [null, { last: 1, even: false }, { last: 4, even: true }],
    line: [null, 1900],
  }).map(lines.poolLine),
  '11': every<Parameters<typeof lines.searchLine>[0]>({
    running: [null, 'all', 'last'],
    all: [null, typedIn('all', 150), typedIn('all', 600)],
    last: [null, typedIn('last', 150), typedIn('last', 600)],
  }).map(lines.searchLine),
  '12': every<Parameters<typeof lines.wallLine>[0]>({
    painting: either,
    turns: either,
    slow: either,
    clash: either,
    missing: [null, 0, 1, 7],
  }).map(lines.wallLine),
  '13': every<Parameters<typeof lines.fallbackLine>[0]>({
    phase: ['idle', 'main', 'worker'],
    off: either,
    failed: either,
    worker: either,
    main: either,
  }).map(lines.fallbackLine),
  '14': every<Parameters<typeof lines.offscreenLine>[0]>({
    supported: either,
    failed: either,
    blocked: either,
    sent: either,
    finger: either,
    late: either,
    touched: either,
    hasMap: either,
    ending: [null, 'led', 'fell', 'straight', 'mapped', 'alone'],
    kept: [null, ...either],
    again: either,
  }).map(lines.offscreenLine),
  '04': every<Parameters<typeof lines.offloadLine>[0]>({
    phase: ['idle', 'main', 'worker'],
    main: [null, 0.4, 60, 1712],
    worker: [null, 0.3, 9.4, 61, 1698, 3000],
    failed: [false, true],
    size: [null, 'chiquita'],
  }).map(lines.offloadLine),
};

describe('lesson lines', () => {
  it('each one is a single idea: twelve words at most', () => {
    for (const [lesson, said] of Object.entries(SAID)) {
      for (const { text } of said) {
        expect(words(text), `${lesson}: ${text}`).toBeGreaterThan(0);
        expect(words(text), `${lesson}: ${text}`).toBeLessThanOrEqual(12);
      }
    }
  });

  it('two short sentences go one under the other, never cut in the middle', () => {
    expect(lines.inLines('Estoy ocupado. La página no contesta.')).toBe(
      'Estoy ocupado.\nLa página no contesta.',
    );
    expect(lines.inLines('Me ocupó 1,5 s. ¿Y si la arregla el worker?')).toContain('s.\n¿Y');
    const long = 'Tardé parecido. La diferencia es que tu página siguió viva.';
    expect(lines.inLines(long)).toBe(long);
    expect(lines.inLines('Mandale algo al worker.')).toBe('Mandale algo al worker.');
  });

  it('the bubble is as wide as what it says, in one line or in two', () => {
    expect(lines.bubbleLetters('Mandale algo al worker.')).toBe(23);
    expect(lines.bubbleLetters('Estoy ocupado. La página no contesta.')).toBe(22);
    expect(lines.bubbleLetters('Tardé parecido. La diferencia es que tu página siguió viva.')).toBe(
      35,
    );
  });

  it('04: it says who won only by what was measured', () => {
    const said = (main: number, worker: number) =>
      lines.offloadLine({ phase: 'idle', main, worker, failed: false, size: null }).text;
    expect(said(1700, 1750)).toContain('parecido');
    expect(said(1700, 2900)).toContain('Tardé más');
    expect(said(1700, 900)).toContain('Tardé menos');
    expect(said(0.5, 1.6)).toContain('conviene que lo haga yo');
    expect(said(0.5, 0.4)).toContain('da igual');
  });

  it('09: twice as many is only praised if it was really faster', () => {
    const said = (all: number, twice: number) =>
      lines.limitsLine({ team: 0, spots: 8, fit: 8, one: 4000, all, twice }).text;
    expect(said(500, 520)).toContain('no ayudó');
    expect(said(500, 450)).toContain('no ayudó');
    expect(said(500, 300)).toContain('había más lugar');
  });

  it('09: it never says that more go at once than the ones that fit', () => {
    const said = (team: number, spots: number) =>
      lines.limitsLine({ team, spots, fit: 8, one: null, all: null, twice: null }).text;
    expect(said(8, 8)).toBe('Van 8 a la vez.');
    expect(said(16, 8)).toBe('Son 16, pero entran 8 a la vez.');
    expect(said(2, 1)).toBe('Son 2, pero entra 1 a la vez.');
    expect(said(64, 64)).toBe('Van 64 a la vez.');
  });

  it('10: by hand, it says who got too much only if somebody did', () => {
    const quiet = { running: null, seen: true, free: null, line: null };
    const said = (even: boolean, line: number | null) =>
      lines.poolLine({ ...quiet, hand: { last: 2, even }, line }).text;
    expect(said(false, null)).toContain('El 2 quedó tapado');
    expect(said(true, null)).toContain('Quedó parejo');
    expect(said(false, 1900)).toContain('no sabe cuál pesa más');
    expect(said(true, 1900)).toContain('Empataste');
  });

  it('10: the boxes are closed only until somebody opened them, by hand or from the line', () => {
    const said = (seen: boolean, line: number | null) =>
      lines.poolLine({ running: null, seen, free: null, hand: null, line }).text;
    expect(said(false, null)).toContain('cajas cerradas');
    expect(said(true, null)).toContain('Repartilas otra vez');
    expect(said(false, 1900)).toContain('¿Le empatás a la fila?');
  });

  it('15: it blames the pieces only if they were really slower, whichever went first', () => {
    const whole = { pieces: 1, ms: 2 };
    const cut = { pieces: 1000, ms: 20 };
    const said = (last: typeof whole, before: typeof whole) =>
      lines.cloneCostLine({ running: false, last, before }).text;
    expect(said(cut, whole)).toContain('en pedacitos me cuesta más');
    expect(said(whole, cut)).toContain('en pedacitos me cuesta más');
    expect(said({ ...cut, ms: 2.1 }, whole)).toContain('parecido');
  });

  it('11: it says that the old ones came first only if they did', () => {
    const said = (all: Round | null, last: Round | null) =>
      lines.searchLine({ running: null, all, last }).text;
    expect(said(typedIn('all', 150), null)).toContain('Primero llegaron las viejas');
    expect(said(typedIn('all', 600), null)).toContain('no se juntó nada');
    expect(said(typedIn('all', 150), typedIn('last', 150))).toContain('ni salieron');
    expect(said(typedIn('all', 600), typedIn('last', 600))).toContain('parecido');
    expect(said(null, typedIn('last', 150))).toContain('¿Y si pido una por letra?');
  });

  it('03: it asks for something to send, and the worker answers', () => {
    const quiet = { empty: false, failed: false, answered: false };
    expect(lines.messageLine(quiet).who).toBe('main');
    expect(lines.messageLine({ ...quiet, answered: true }).who).toBe('worker');
    expect(lines.messageLine({ ...quiet, answered: true, empty: true }).text).toContain('Escribí');
  });
});
