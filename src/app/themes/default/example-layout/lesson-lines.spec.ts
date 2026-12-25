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
    last: [null, false, true],
    survived: either,
  }).map(lines.errorLine),
  '06': every<Parameters<typeof lines.lifecycleLine>[0]>({
    status: ['idle', 'running', 'terminated', 'done'],
    births: [0, 1, 2],
  }).map(lines.lifecycleLine),
  '07': every<Parameters<typeof lines.transferLine>[0]>({
    last: [null, 'copy', 'give'],
    copyMs: [0.04, 15.2],
  }).map(lines.transferLine),
  '15': every<Parameters<typeof lines.cloneCostLine>[0]>({
    running: either,
    last: [null, { pieces: 1, ms: 2 }, { pieces: 1000, ms: 48.2 }],
    before: [null, { pieces: 1, ms: 2 }, { pieces: 200_000, ms: 1200 }],
  }).map(lines.cloneCostLine),
  '09': every<Parameters<typeof lines.limitsLine>[0]>({
    team: [0, 1, 64],
    boxes: [128],
    fit: [32],
    one: [null, 4200],
    all: [null, 300, 4100],
    twice: [null, 200, 4300],
  }).map(lines.limitsLine),
  '10': every<Parameters<typeof lines.poolLine>[0]>({
    team: [0, 1, 4],
    one: [null, 1400, 5200],
    four: [null, 1300],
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
    running: either,
    blocked: either,
    kept: [null, ...either],
  }).map(lines.offscreenLine),
  '04': every<Parameters<typeof lines.offloadLine>[0]>({
    phase: ['idle', 'main', 'worker'],
    main: [null, 0.4, 60, 1712],
    worker: [null, 0.3, 9.4, 61, 1698, 3000],
    size: [null, 'muchísimo'],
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
    expect(lines.inLines('Me ocupó 1,5 s. ¿Y si la hace el worker?')).toContain('s.\n¿Y');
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
      lines.offloadLine({ phase: 'idle', main, worker, size: null }).text;
    expect(said(1700, 1750)).toContain('parecido');
    expect(said(1700, 2900)).toContain('Tardé más');
    expect(said(1700, 900)).toContain('Tardé menos');
    expect(said(0.5, 1.6)).toContain('conviene que lo haga yo');
    expect(said(0.5, 0.4)).toContain('da igual');
  });

  it('09: twice as many is only praised if it was really faster', () => {
    const said = (all: number, twice: number) =>
      lines.limitsLine({ team: 0, boxes: 32, fit: 8, one: 4000, all, twice }).text;
    expect(said(500, 520)).toContain('no terminó antes');
    expect(said(500, 450)).toContain('no terminó antes');
    expect(said(500, 300)).toContain('había más lugar');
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
