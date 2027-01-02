import { PhotoJob, PhotoOrder, STRIPS } from '../../../../core/domain/workers/photo.worker.logic';
import { WorkerLike } from '../../../../core/domain/workers/worker-like';
import type { Scene } from '../scene/scene';
import { ScriptedScene } from '../story.levels';
import type { Mark } from '../story.save';
import { STAR_IDS, StarId } from '../story.stars';
import { LAMPS, secs } from '../story.taps';
import { BACK } from './level.beats';
import { MARKS } from './level.marks';
import type { PageParts } from './level.page';
import { LevelPlay, Line, Way } from './level.play';
import { LEVEL_SCRIPTS, playLevel } from './level.scripts';
import { pieces } from './level.words';

/** How much main works on a photo in the tests, whatever the time he is given. */
const PASSES = 7;
/** How the list of the locked box starts, once it is sorted. */
const SORTED = ['Acosta', 'Álvarez', 'Benítez'];
const ROWS = new Uint8ClampedArray();

/** Who each of the last boxes is for, and who it isn't. */
const RIGHT: Record<ScriptedScene, string> = {
  prologue: 'worker',
  counter: 'main',
  queue: 'worker',
  fan: 'css',
};
const WRONG: Record<ScriptedScene, string> = {
  prologue: 'main',
  counter: 'worker',
  queue: 'main',
  fan: 'main',
};
/** In the hard round there are three to choose from in some of them, and this is the one that does it. */
const BEST: Partial<Record<ScriptedScene, string>> = { prologue: 'worker', counter: 'other' };
const SCENES = Object.keys(RIGHT) as ScriptedScene[];
/** Who moves each thing of the page in "Lo que no se congela". */
const WHOSE = ['clock: main', 'fan: compositor', 'strip: compositor'];

interface Player {
  /** Touches each time main has the box; the last one repeats. */
  taps: number[];
  /** How many times to give the last box to the wrong one. */
  mistakes: number;
  /** In how many pieces to cut the box of the queue, each time it is asked; the last one repeats. */
  cuts: string[];
  /** Touches while main does it in pieces: one each time a piece starts, in the first ones. */
  tapsInPieces: number;
  /** What the computer takes of its own in each of them. */
  lag: number;
  /** What to do when there was nothing to see: `again` or `skip`. */
  gaveUp: boolean;
  /** Stars from other days. */
  stars: readonly StarId[];
  /** The way out was seen another day, and the question wasn't answered. */
  reached: boolean;
  /** Or it was, and wrong. */
  erred: boolean;
  /** The first worker breaks: from the start, or with the order of this number. */
  workerBreaks: boolean | number;
  /** Another touch comes when main has just finished. */
  late: boolean;
  /** And one with the box still on its way. */
  early: boolean;
  /** Stops the level once, with a worker at the box. */
  rests: boolean;
  /** What is going to stop in "Lo que no se congela", or `drop` for "No sé". */
  bet: string;
  /** Slides the strip while main is busy. */
  slides: boolean;
  /** Plays with the sound on. */
  sound: boolean;
  /** Which of the two animations of CSS is going to stop. */
  pick: string;
  /** Who gets the box when there are three to choose from. */
  who: string;
  /** Stays for a while at the end and hears all that is said, instead of going on at once. */
  stays: boolean;
  /** Whole, one more box, or the short one for whoever has it all; and how it went the last time. */
  way: Way;
  last: Mark | null;
  /** How many rematches there were before. */
  go: number;
}

/** Main schedules the music this far ahead: away for longer than that, and it is cut. */
const MUSIC_AHEAD_MS = 160;

/** Plays a level until its goodbye, with everything around it made of paper. */
async function playThrough(id: ScriptedScene, player: Partial<Player> = {}) {
  const { stars = [], workerBreaks = false, late = false, early = true } = player;
  const taps = [...(player.taps ?? [3])];
  const cuts = [...(player.cuts ?? ['25'])];
  const marks: number[] = [];
  let mistakes = player.mistakes ?? 0;
  let rests = player.rests ?? false;
  let inPieces = 0;
  let musicCuts = 0;
  let stayed = 0;
  const lines: Line[] = [];
  const asked: string[][] = [];
  /** What was the only thing to do, and main had nothing to say if you took long. */
  const speechless: string[] = [];
  /** What each answer was worth. */
  const stakes: (readonly StarId[])[] = [];
  const won: StarId[] = [];
  const events: string[] = [];
  /** What the workers were asked to do. */
  const orders: unknown[] = [];
  const lent = new Set<number>();
  let breaks = workerBreaks === true;
  /** What the last button brings. */
  let restarted: Way | undefined;
  /** What the button to play again said. */
  let again: string | undefined;
  /** Each time the page got stuck: the ring of the corner, and whether the crank was turning. */
  const stuck: { ms: number; ring: number | null; cranks: boolean }[] = [];
  /** What had just been said when the compositor came out. */
  let cameOut: string | undefined;
  /** The worker of the lamps is at a job himself: from when, and until when. */
  let his = { from: 0, to: 0 };

  const page: PageParts = {
    workerReady: () => {
      const ready = !breaks;
      breaks = false;
      return Promise.resolve(ready);
    },
    // Main's clock runs here, so it stops with him; the worker's goes on by itself.
    startLamps() {
      const started = performance.now();
      let n = 0;
      const timer = setInterval(() => {
        play.tick('main', performance.now());
        if (++n === LAMPS) clearInterval(timer);
      }, 500);
      for (let i = 1; i <= LAMPS; i++) {
        const at = started + i * 500;
        setTimeout(() => play.tick('worker', at > his.from && at < his.to ? his.to : at), i * 500);
      }
    },
    workerPaints: true,
    workerWorks: (job) => {
      if (!('ms' in job)) throw new Error('nobody did this one before');
      his = { from: performance.now(), to: performance.now() + job.ms };
      return new Promise((done) => setTimeout(() => done(true), job.ms));
    },
    pause: () => undefined,
    change: ({ type }) => events.push(type),
    workerChanges: () => {
      events.push('no-page');
      return Promise.resolve('ReferenceError: document is not defined');
    },
    spin: (by, what) => events.push(`${what} ${by}`),
    drive: ({ clock, fan }) => events.push(`clock ${clock}, fan ${fan}`),
    load: (bars) => events.push(bars.join(' or ')),
    credit: (thing, by) => events.push(`${thing}: ${by}`),
    forgetBet: () => undefined,
    slid: () => player.slides ?? false,
    paint: () => undefined,
    // A real canvas throws, too: what was lent is not here any more.
    lend: (sheet) => {
      if (lent.has(sheet)) throw new Error(`${sheet} was lent already`);
      lent.add(sheet);
      return null;
    },
    keep: () => events.push('keep'),
  };

  const tray = new Proxy({}, { get: () => () => Promise.resolve() });
  const balls = {
    fill: (spots: readonly unknown[]) => events.push(`${spots.length} balls`),
    take: () => events.push('takes them'),
  };
  // Whatever the scene is asked to do is just written down.
  const scene = new Proxy({} as Scene, {
    get: (_, name: string) => {
      if (name === 'tray') return tray;
      if (name === 'balls') return balls;
      return () => {
        events.push(name);
        // While the box comes down he still answers: these don't count as waiting.
        if (name === 'dropOnMain' && early) play.touch(performance.now(), { x: 470, y: 300 });
        return Promise.resolve();
      };
    },
  });

  const newWorker = (): WorkerLike => {
    const worker: WorkerLike = {
      onmessage: null,
      onerror: null,
      onmessageerror: null,
      postMessage: (order: unknown) => {
        orders.push(order);
        if (workerBreaks === orders.length) breaks = true;
        setTimeout(() => {
          if (breaks) {
            breaks = false;
            worker.onerror?.({ message: 'x', preventDefault: () => undefined } as ErrorEvent);
          } else {
            const painted = [{ from: 0, rows: new Uint8ClampedArray(), passes: 1 }];
            const data = { type: 'done', first: SORTED, ms: 400, painted };
            worker.onmessage?.({ data } as MessageEvent);
          }
        }, 400);
      },
      terminate: () => events.push('terminate'),
    };
    return worker;
  };

  /** Main is busy for `ms`, and nobody else does anything. */
  const busy = (ms: number) => {
    expect(ms).toBeLessThanOrEqual(2500);
    if (ms > MUSIC_AHEAD_MS) musicCuts++;
    stuck.push({ ms, ring: play.ring(), cranks: play.cranks() });
    const n = taps.length > 1 ? taps.shift()! : taps[0];
    // The clock moves and nothing else does: the touches come in all together, at the end.
    blocked += ms;
    const now = performance.now();
    for (let i = n; i > 0; i--) play.touch(now - i * 200, { x: 470, y: 300 });
    // And one right after he finished, before he gets to say anything.
    if (late) setTimeout(() => play.touch(performance.now(), { x: 470, y: 300 }), 20);
  };
  /** One piece: the clock moves and nothing else does. The touch comes in when it ends. */
  const piece = (ms: number) => {
    if (ms > MUSIC_AHEAD_MS) musicCuts++;
    const at = performance.now();
    blocked += ms + (player.lag ?? 0);
    if (inPieces-- > 0) setTimeout(() => play.touch(at));
  };
  function* fix(job: PhotoJob) {
    if (!('strips' in job)) throw new Error('main is the first one with each photo');
    if (play.iced()) {
      busy(job.ms);
      yield { from: 0, rows: ROWS, passes: PASSES };
      return;
    }
    inPieces = player.tapsInPieces ?? 3;
    for (let from = 0; from < job.strips; from++) {
      piece(job.ms / job.strips);
      yield { from, rows: ROWS, passes: PASSES };
    }
  }

  const play: LevelPlay = new LevelPlay({
    scene,
    page,
    newWorker,
    box: () => ({ words: ['foto'], print: { old: 'old', fixed: 'fixed' } }),
    fix,
    sort: (ms) => {
      busy(ms);
      return SORTED;
    },
    reached: () => player.reached ?? false,
    reach: () => events.push('way out'),
    erred: () => player.erred ?? false,
    err: () => events.push('wrong'),
    has: (star) => stars.includes(star) || won.includes(star),
    win: (star) => won.push(star),
    mood: () => undefined,
    musicCuts: () => (player.sound ? musicCuts : null),
    iceBreaks: () => events.push('ice breaks'),
    hatchOpens: () => events.push('hatch'),
    cheer: () => events.push('cheer'),
    sawCode: () => false,
    pointAtCode: () => events.push('code'),
    last: player.last ?? null,
    leaveMark: (mark) => marks.push(mark),
    restart: (way) => (restarted = way),
  });

  const level = LEVEL_SCRIPTS[id]();
  let over = false;
  const run = play.run((p) => playLevel(p, level, player.way, player.go)).then(() => (over = true));

  for (let i = 0; i < 3000 && !over; i++) {
    const line = play.line();
    if (line && lines.at(-1) !== line) lines.push(line);
    if (play.compositor() === 'out') cameOut ??= line?.text ?? '';
    const ids = play.choices().map((c) => c.id);
    if (play.told()) again = play.choices()[0]?.label ?? again;
    const listens = player.stays && play.told() && (play.reading() || stayed++ < 10);
    if (ids.length && !play.unread() && !listens) {
      asked.push(ids);
      stakes.push(play.stakes());
      events.push(`ask ${ids.join('/')}`);
      if (ids.length === 1 && !play.told() && !play.choices()[0].nudges) speechless.push(ids[0]);
      if (ids.length === 1) play.choose(ids[0]);
      else if (ids.includes('skip')) play.choose(player.gaveUp ? 'skip' : 'again');
      else if (ids.every(Number)) play.choose(cuts.length > 1 ? cuts.shift()! : cuts[0]);
      else if (ids.includes('strip')) play.choose(player.bet ?? 'clock');
      else if (ids.includes('none')) {
        const { pick = 'none' } = player;
        play.choose(ids.includes(pick) ? pick : 'none'); // each time they are others
      } else if (ids.length === 3) play.choose(player.who ?? BEST[id]!);
      else play.choose(mistakes-- > 0 ? WRONG[id] : RIGHT[id]);
    }
    const jobs = play.rounds().at(-1)?.jobs ?? [];
    if (rests && jobs.some((job) => job.lane !== 'main' && !job.to)) {
      rests = false;
      play.pause();
      await vi.advanceTimersByTimeAsync(300);
      play.resume();
    }
    await vi.advanceTimersByTimeAsync(100);
  }
  await run;
  return {
    lines,
    texts: lines.map((l) => l.text),
    asked,
    speechless,
    stakes,
    won,
    events,
    orders,
    marks,
    again,
    restarted,
    stuck,
    cameOut,
    sheets: play.sheets(),
    seal: play.seal(),
    bravo: level.bravo,
    code: level.code,
    goodbye: level.goodbye,
  };
}

/** How long the page was blocked in a test: time that passed without any timer running. */
let blocked = 0;

const ALL: readonly StarId[] = STAR_IDS;

describe('los guiones de los niveles', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    blocked = 0;
    const now = performance.now.bind(performance);
    vi.spyOn(performance, 'now').mockImplementation(() => now() + blocked);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it.each(SCENES)('%s: acertar a la primera da dos estrellas, y queda la difícil', async (id) => {
    const { won, texts, bravo, again, restarted } = await playThrough(id);
    expect(won).toEqual(['solved', 'first']);
    expect(texts.at(-1)).toBe(bravo);
    expect(again).toMatch(/^La difícil: ./);
    expect(restarted).toBe('hard');
  });

  it.each(SCENES)('%s: ninguna estrella es por mirar, y se sabe antes cuánto vale', async (id) => {
    const { asked, stakes, events } = await playThrough(id, { mistakes: 1 });
    const question = asked.findIndex((ids) => ids.includes(RIGHT[id]) && ids.length === 2);
    // Nothing before it is worth a star, not even the bet: that one is a guess.
    expect(stakes.slice(0, question).flat()).toEqual([]);
    expect(stakes.slice(question)).toEqual([['solved', 'first'], ['solved'], []]);
    expect(events.indexOf('way out')).toBeGreaterThan(-1);
  });

  it.each(SCENES)(
    '%s: te espera para soltar la caja, para llamar al worker y para elegir, y nada más',
    async (id) => {
      const { asked, speechless } = await playThrough(id);
      expect(speechless).toEqual([]);
      const waits = asked.map((ids) => ids.length > 1 || ids[0]);
      const YOURS: Record<ScriptedScene, (string | true)[]> = {
        prologue: ['drop', 'knock', true, 'again'],
        counter: ['drop', true, 'again'],
        // The scissors are yours, too.
        queue: ['drop', true, true, 'again'],
        // Here a bet lets the box go.
        fan: [true, 'knock', true, 'again'],
      };
      expect(waits).toEqual(YOURS[id]);
    },
  );

  it.each(SCENES)('%s: al ganar se festeja una vez, y ya se puede seguir', async (id) => {
    const { events, seal } = await playThrough(id, { stays: true });
    expect(events.filter((e) => e === 'cheer')).toHaveLength(1);
    expect(events.slice(events.indexOf('cheer') + 1)).toEqual(['code', 'ask again']);
    expect(seal).toEqual({ words: LEVEL_SCRIPTS[id]().seal, fresh: true });
    // Whoever is in a hurry doesn't have to see it.
    const { texts, bravo } = await playThrough(id);
    expect(texts.at(-1)).toBe(bravo);
  });

  it('en cada sello entra la idea del nivel: dos mitades cortas, y ninguno repite la de otro', () => {
    const seals = SCENES.map((id) => LEVEL_SCRIPTS[id]().seal);
    for (const half of seals.flat()) {
      expect(half.length, half).toBeLessThanOrEqual(15);
      expect(half, 'it is a stamp, not a sentence').not.toMatch(/[.!]$/);
    }
    expect(new Set(seals.map(([first]) => first)).size).toBe(SCENES.length);
  });

  it.each(SCENES)('%s: el código no se abre solo: al final main dice dónde está', async (id) => {
    const { events, texts, bravo, code } = await playThrough(id, { stays: true });
    expect(texts.slice(-3)).toEqual([bravo, expect.stringMatching(/^Queda la difícil: /), code]);
    expect(events.filter((e) => e === 'code')).toHaveLength(1);
    expect(events.slice(-2)).toEqual(['code', 'ask again']);
    expect(pieces(code).filter(({ opens }) => opens)).toHaveLength(1);
  });

  it.each(SCENES)('%s: una idea por globo, en doce palabras', async (id) => {
    const goes = [
      await playThrough(id),
      await playThrough(id, { taps: [1], mistakes: 1 }),
      await playThrough(id, { taps: [0, 4], tapsInPieces: 0, cuts: ['4', '100'] }),
      await playThrough(id, { taps: [4], cuts: ['4', '25'] }),
      await playThrough(id, { bet: 'fan', slides: true }),
      await playThrough(id, { bet: 'strip' }),
      await playThrough(id, { bet: 'drop' }),
      await playThrough(id, { sound: true }),
      await playThrough(id, { sound: true, slides: true }),
      await playThrough(id, { stays: true }),
    ];
    for (const line of new Set(goes.flatMap((go) => go.texts))) {
      expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(12);
      expect(line, 'starts and ends as a sentence').toMatch(/^[«¡¿\p{Lu}\d].*[.!?…]$/u);
      expect(line, 'main is busy, he is not frozen').not.toMatch(/congel/i);
      expect(line, 'no long dashes').not.toContain(String.fromCharCode(0x2014));
    }
  });

  it.each(SCENES)(
    '%s: errar no cierra nada: pasa de verdad, se vuelve a preguntar y queda la revancha',
    async (id) => {
      const { won, asked, texts, bravo, again, restarted, events } = await playThrough(id, {
        mistakes: 2,
      });
      expect(asked.filter((ids) => ids.includes(RIGHT[id]))).toHaveLength(3);
      // It is solved, and it ends the same: code is only mentioned if you stay.
      expect(won).toEqual(['solved']);
      expect(events).not.toContain('code');
      expect(texts.at(-1)).toBe(bravo);
      expect([again, restarted]).toEqual(['Revancha', 'rematch']);
    },
  );

  it.each(SCENES)('%s: irse después de errar no la vuelve a hacer la primera', async (id) => {
    expect((await playThrough(id)).events).not.toContain('wrong');
    expect((await playThrough(id, { mistakes: 1 })).events).toContain('wrong');
    // It is asked again, for what is still there to win; and then comes the rematch.
    const back = await playThrough(id, { reached: true, erred: true });
    expect(back.stakes[0]).toEqual(['solved']);
    expect(back.won).toEqual(['solved']);
    expect(back.texts.some((text) => text.startsWith('¡Ahora sí!'))).toBe(true);
    expect([back.again, back.restarted]).toEqual(['Revancha', 'rematch']);
  });

  describe('la revancha', () => {
    const rematch = (id: ScriptedScene, player: Partial<Player> = {}) =>
      playThrough(id, { stars: ['solved'], ...player, way: 'rematch' });

    it.each(SCENES)('%s: es una caja sola, que no es la misma, y da la estrella', async (id) => {
      const question = async (go: number) => {
        const { won, texts, asked, stakes, goodbye, restarted } = await rematch(id, { go });
        expect(won).toEqual(['first']);
        expect(stakes).toEqual([['first'], []]);
        expect(asked).toHaveLength(2); // who, and what to play next
        expect(texts.at(-1)).toBe(goodbye);
        expect(restarted).toBe('hard');
        return texts[0];
      };
      const first = await playThrough(id, { mistakes: 1 });
      expect(first.texts).not.toContain(await question(0));
      await question(1);
    });

    it.each(SCENES)('%s: si no sale se ve qué pasó, y la estrella sigue guardada', async (id) => {
      const { won, texts, asked, again, restarted } = await rematch(id, { mistakes: 1 });
      expect(won).toEqual([]);
      expect(asked.filter((ids) => ids.includes(RIGHT[id]))).toHaveLength(1); // nobody insists
      expect(texts.at(-1)).toBe('Te la sigo guardando. ¿Va otra?');
      expect([again, restarted]).toEqual(['Revancha', 'rematch']);
    });

    it.each(SCENES)('%s: una idea por globo, en doce palabras', async (id) => {
      for (const go of [0, 1]) {
        for (const mistakes of [0, 1]) {
          const { texts } = await rematch(id, { go, mistakes, taps: [2] });
          for (const line of texts) {
            expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(12);
            expect(line, line).toMatch(/^[«¡¿\p{Lu}\d].*[.!?…]$/u);
          }
        }
      }
    });
  });

  it.each(SCENES)(
    '%s: al volver con todo ganado, el sello sigue ahí y se puede jugar otra vez',
    async (id) => {
      const back = await playThrough(id, { stars: ALL, stays: true });
      expect(back.texts).toEqual([BACK]);
      expect(back.again).toMatch(/^Otra vez, ./);
      expect(back.seal).toMatchObject({ fresh: false });
      // Nothing happens again, and nobody celebrates it nor says where the code is. It is all as it was
      // left: the photo that was fixed, or who moves each thing.
      const left = { prologue: ['keep', 'terminate'], counter: [], fan: WHOSE };
      expect(back.events).toEqual([...{ ...left, queue: left.prologue }[id], 'ask again']);
      expect(back.won).toEqual([]);
    },
  );

  it.each(SCENES)('%s: quien vuelve va derecho a lo que le falta', async (id) => {
    // To the question, if that is where it was left; to the rematch; and to the hard round.
    const question = await playThrough(id, { reached: true });
    expect(question.asked[0]).toContain(RIGHT[id]);
    expect(question.stakes[0]).toEqual(['solved', 'first']);
    const rematch = await playThrough(id, { stars: ['solved'] });
    expect(rematch.asked[0]).toContain(RIGHT[id]);
    expect(rematch.stakes[0]).toEqual(['first']);
    const hard = await playThrough(id, { stars: ['solved', 'first'], cuts: ['12'] });
    expect(hard.stakes[0]).toEqual(['hard']);
    expect(hard.asked[0].length).toBeGreaterThan(2);
  });

  it('sin tocar a main se llega igual a la pregunta y a sus estrellas', async () => {
    for (const id of ['prologue', 'queue'] as const) {
      const { won } = await playThrough(id, {
        taps: [0],
        tapsInPieces: 0,
        early: false,
        gaveUp: true,
      });
      expect(won, id).toEqual(['solved', 'first']);
    }
  });

  it('a quien lo tocó antes de que cayera la caja no le dice que no lo tocó', async () => {
    const { texts } = await playThrough('prologue', { taps: [0] });
    expect(texts).toContain('Volví. Me tocaste antes de la caja, y te contesté.');
    const { texts: never } = await playThrough('prologue', { taps: [0], early: false });
    expect(never).toContain('Volví. Con la caja puesta no me tocaste.');
  });

  it('en la fila, sin tocar nada no hay de qué hablar: se prueba otra vez', async () => {
    const { texts } = await playThrough('queue', { taps: [0, 0, 5] });
    expect(texts.filter((t) => t.startsWith('No llegaste'))).toHaveLength(2);
    expect(texts).toContain('Volví. Tus 5 toques me esperaron en la bandeja, en orden.');
  });

  it('en la fila, a quien no quiere tocar no se lo encierra: ve el resto igual', async () => {
    const { won, asked } = await playThrough('queue', {
      taps: [0, 0, 2],
      gaveUp: true,
      tapsInPieces: 0,
    });
    expect(asked.slice(0, 3)).toEqual([['drop'], ['again', 'skip'], ['4', '25', '100']]);
    expect(won).toEqual(['solved', 'first']);
  });

  it('si los pedazos son muy largos la raya se pasa, y quedan los cortes más finos', async () => {
    const { asked, texts, won } = await playThrough('queue', { cuts: ['4', '25'] });
    expect(asked.filter((ids) => ids.includes('100'))).toEqual([
      ['4', '25', '100'],
      ['25', '100'],
    ]);
    expect(texts).toContain('Uno esperó 0,6\xa0s y pasó la raya. ¿En cuántos pedazos?');
    expect(texts).toContain('Ninguno pasó la raya, y parar 24 veces casi no costó.');
    expect(won).toEqual(['solved', 'first']); // it is part of the way: the question comes later
  });

  it('con pedazos largos no se gana por no haber tocado', async () => {
    const { asked, texts } = await playThrough('queue', { cuts: ['4', '100'], tapsInPieces: 0 });
    expect(texts).toContain('No tocaste. Habrías esperado hasta 0,6\xa0s. ¿En cuántos pedazos?');
    expect(asked.filter((ids) => ids.includes('100'))).toHaveLength(2);
    expect(texts).toContain('Ni un toque. Habrías esperado menos de 0,1\xa0s.');
  });

  it('la caja cerrada no se corta: la tijera rebota y la pregunta es quién la hace', async () => {
    const { events } = await playThrough('queue');
    const last = events.lastIndexOf('ask main/worker');
    expect(events.slice(0, last).filter((e) => e === 'cut')).toHaveLength(2); // the second, for nothing
    expect(events.slice(last)).not.toContain('cut');
  });

  it.each(['prologue', 'fan'] as const)(
    '%s: el worker arregla la misma foto que main, y le da las mismas pasadas',
    async (id) => {
      const { orders } = await playThrough(id);
      expect((orders[0] as PhotoOrder).job).toMatchObject({ passes: [PASSES] });
    },
  );

  it('la última foto es otra, y si la hizo main, la que sigue también: esa ya está arreglada', async () => {
    const pictures = async (mistakes: number) =>
      (await playThrough('prologue', { mistakes })).orders.map(
        (order) => (order as PhotoOrder).job.picture,
      );
    const [first, last] = await pictures(0);
    const [again, other] = await pictures(1);
    expect(last).not.toBe(first);
    expect(again).toBe(first);
    expect([first, last]).not.toContain(other);
    const { orders } = await playThrough('prologue');
    expect((orders[1] as PhotoOrder).job).toMatchObject({ strips: STRIPS }); // nobody did it yet
  });

  it('la caja cerrada de la fila es una lista: el worker la ordena de una sola vez', async () => {
    const { orders } = await playThrough('queue');
    expect(orders).toMatchObject([{ type: 'sort' }]);
  });

  it('un toque de cuando main ya terminó no se cuenta como si lo hubiera hecho esperar', async () => {
    const { texts } = await playThrough('prologue', { taps: [0], late: true, early: false });
    expect(texts).toContain('Volví. Con la caja puesta no me tocaste.');
    const { texts: two } = await playThrough('prologue', { taps: [2], late: true });
    expect(two).toContain('Volví. Me tocaste 2 veces y no te contesté.');
  });

  it('los toques que esperaron vuelven como pelotas, y main las levanta: ninguno se pierde', async () => {
    const { events } = await playThrough('prologue', { taps: [4] });
    expect(events.indexOf('4 balls')).toBeGreaterThan(events.indexOf('ice breaks'));
    expect(events.indexOf('takes them')).toBeGreaterThan(events.indexOf('thaw'));
  });

  it('los toques que se dicen son los que se hicieron', async () => {
    const { texts } = await playThrough('prologue', { taps: [4] });
    expect(texts).toContain('Volví. Me tocaste 4 veces y no te contesté.');
    const { texts: one } = await playThrough('queue', { taps: [1] });
    expect(one).toContain('Volví. Tu toque me esperó en la bandeja.');
  });

  it('si el worker no arranca, lo dice y se prueba de nuevo', async () => {
    const { texts, won, events } = await playThrough('prologue', { workerBreaks: true });
    expect(events).toContain('fumble');
    expect(texts).toContain('Uy, no pude arrancar. Probemos de nuevo.');
    expect(won).toEqual(['solved', 'first']);
  });

  it.each([
    ['prologue', 2],
    ['queue', 1],
  ] as const)(
    '%s: si no arranca con la última caja, la estrella ya está: viene otro, o queda así',
    async (id, order) => {
      const go = (gaveUp: boolean) => playThrough(id, { workerBreaks: order, gaveUp });
      const [again, skip] = [await go(false), await go(true)];
      for (const { texts, won, asked, bravo } of [again, skip]) {
        expect(texts).toContain('Uy, no pude arrancar. ¿Probamos de nuevo?');
        expect(won).toEqual(['solved', 'first']);
        expect(asked.filter((ids) => ids.includes('skip'))).toEqual([['again', 'skip']]);
        expect(texts.at(-1)).toBe(bravo);
      }
      // Main doesn't say that a photo is like new if nobody fixed it.
      if (id === 'prologue') expect(skip.bravo).not.toBe(again.bravo);
      const dones = [again, skip].map(({ events }) => events.filter((e) => e === 'deliver').length);
      expect(dones[0]).toBe(dones[1] + 1);
    },
  );

  it('los dos relojes no arrancan hasta que el worker está', async () => {
    const { asked, texts, won } = await playThrough('counter', { workerBreaks: true });
    expect(texts).toContain('Uy, no pude arrancar. Probemos de nuevo.');
    expect(asked.slice(0, 2)).toEqual([['again'], ['drop']]);
    expect(won).toEqual(['solved', 'first']);
  });

  it('la primera vez que la página se traba no se mueve nada; desde la segunda, un aro', async () => {
    const [first, ...later] = (await playThrough('prologue', { mistakes: 1 })).stuck;
    expect(first.ring).toBeNull();
    expect(later).toHaveLength(1);
    for (const id of SCENES.slice(1)) later.push(...(await playThrough(id)).stuck);
    for (const { ms, ring } of later) expect(ring).toBe(ms);
  });

  it.each([
    ['clock', '¡Le diste! Se frenó mi reloj. ¿Quién movía lo demás?'],
    ['fan', '¡Casi! El ventilador siguió: se frenó mi reloj. ¿Quién movía lo demás?'],
    ['strip', '¡Casi! La tira siguió: se frenó mi reloj. ¿Quién movía lo demás?'],
    ['drop', 'Se frenó mi reloj y lo demás siguió. ¿Quién lo movía?'],
  ])('se apuesta antes de verlo, y errar no saca nada: %s', async (bet, told) => {
    const { texts, asked, won } = await playThrough('fan', { bet });
    expect(asked[0]).toEqual(['clock', 'fan', 'strip', 'drop']);
    expect(texts).toContain(told);
    expect(won).toEqual(['solved', 'first']);
  });

  it('el compositor sale recién cuando main pregunta quién movía lo que no se frenó', async () => {
    const still = await playThrough('fan');
    expect(still.cameOut).toBe('¡Le diste! Se frenó mi reloj. ¿Quién movía lo demás?');
    expect(still.events.filter((event) => event.includes(': '))).toEqual(WHOSE);
    expect(still.events.filter((event) => event === 'hatch')).toHaveLength(1);
    // Only to whoever slid it with main busy: it followed them.
    const slid = await playThrough('fan', { slides: true, bet: 'drop' });
    expect(slid.cameOut).toBe('Se frenó mi reloj y la tira te siguió. ¿Quién la movía?');
    for (const id of SCENES.slice(0, -1)) {
      expect((await playThrough(id)).cameOut, id).toBeUndefined();
    }
  });

  it('su manivela gira mientras algo suyo se mueve, y nada más', async () => {
    const { stuck } = await playThrough('fan', { mistakes: 1 });
    expect(stuck.map(({ cranks }) => cranks)).toEqual([true, false, true]);
  });

  it('a quien vuelve a la pregunta, el compositor ya lo espera afuera', async () => {
    const { cameOut, events, asked } = await playThrough('fan', { reached: true });
    expect(cameOut).toBeDefined();
    expect(events).not.toContain('hatch'); // he was already there: nothing opens
    expect(events.slice(0, 3)).toEqual(WHOSE);
    expect(asked[0]).toEqual(['main', 'css']);
  });

  it.each([
    ['prologue', ['¿Oíste? La música también se cortó: la toco yo.']],
    ['counter', ['Mi música también se cortó: va con un reloj mío.']],
    ['queue', ['¿Oíste? En pedazos, mi música no se corta.']],
    [
      'fan',
      ['¿Oíste? Mi música se cortó y el tambor no.', 'El tambor no: ese lo toca el hilo de audio.'],
    ],
  ] as const)(
    '%s: de la música se habla con el sonido prendido, y sin él nadie la nombra',
    async (id, told) => {
      const about = ({ texts }: { texts: string[] }) =>
        texts.filter((text) => /oíste|música|tambor/i.test(text));
      expect(about(await playThrough(id, { sound: true }))).toEqual(told);
      expect(about(await playThrough(id))).toEqual([]);
    },
  );

  it('en la fila, main dice que la música no se corta sólo cuando fue así', async () => {
    const LINE = '¿Oíste? En pedazos, mi música no se corta.';
    const { texts } = await playThrough('queue', { sound: true, cuts: ['4', '25'] });
    expect(texts.filter((text) => text === LINE)).toHaveLength(1);
    // Not after the four long ones: those did cut it.
    expect(texts.indexOf(LINE)).toBeGreaterThan(
      texts.findIndex((text) => text.endsWith('¿En cuántos pedazos?')),
    );
  });

  it.each(['prologue', 'fan'] as const)(
    '%s: el worker entra cuando golpeás la puerta, y la golpeás vos',
    async (id) => {
      const { events } = await playThrough(id);
      const [asked, knocked, enters] = ['ask knock', 'knock', 'workerEnter'].map((event) =>
        events.indexOf(event),
      );
      expect(asked).toBeGreaterThan(-1);
      expect(knocked).toBeGreaterThan(asked);
      expect(enters).toBeGreaterThan(knocked);
      expect(events.filter((event) => event === 'knock')).toHaveLength(1);
    },
  );

  // On a page with nothing on it, or with the photo as it came, the level looks broken.
  it.each([
    ['prologue', 'worker'],
    ['queue', 'main'],
  ] as const)('%s: quien vuelve encuentra la foto arreglada', async (id, by) => {
    const { sheets } = await playThrough(id, { stars: ALL });
    expect(sheets).toMatchObject([{ job: LEVEL_SCRIPTS[id]().page, by, fixed: true }]);
  });

  it('a quien vuelve por la revancha le traen otra foto, sin arreglar', async () => {
    const { sheets } = await playThrough('prologue', { stars: ['solved'], way: 'rematch', go: 1 });
    expect(sheets).toHaveLength(1);
    expect(sheets[0].job).not.toBe(LEVEL_SCRIPTS['prologue']().page);
    expect(sheets[0].fixed).toBeUndefined();
  });

  describe('la difícil', () => {
    /** How every level can go, the last time and now: by itself, the best there is. */
    const encore = (id: ScriptedScene, last: Mark | null, player: Partial<Player> = {}) =>
      playThrough(id, {
        cuts: ['12'],
        bet: 'fan',
        pick: 'width',
        stars: ALL,
        ...player,
        way: 'hard',
        last,
      });
    /** And something that isn't. */
    const NOT_QUITE: Record<ScriptedScene, Partial<Player>> = {
      prologue: { who: 'both' },
      counter: { who: 'worker' },
      queue: { cuts: ['14'] },
      fan: { pick: 'none' },
    };

    it.each(SCENES)('%s: da la estrella que faltaba si no se puede mejor', async (id) => {
      const stars: StarId[] = ['solved', 'first'];
      const last = { last: 2200, goes: 1 };
      const won = await encore(id, last, { stars });
      expect(won.stakes[0]).toEqual(['hard']);
      expect(won.won).toEqual(['hard']);
      expect(won.events).toContain('celebrate');
      expect(won.texts.at(-1)).toBe(`¡Las tres! ${MARKS[id].compare(won.marks[0], null)}`);
      expect([won.again, won.restarted]).toEqual(['Otra vez', 'hard']);

      const close = await encore(id, last, { stars, ...NOT_QUITE[id] });
      expect(close.won).toEqual([]);
      expect(close.texts.at(-1), 'main leaves the door open').toMatch(/\?$/);
      expect([close.again, close.restarted]).toEqual(['Otra vez', 'hard']);
    });

    it.each(SCENES)('%s: la primera vuelta deja su marca', async (id) => {
      expect((await playThrough(id)).marks).toHaveLength(1);
      // Whoever comes back with all of it played nothing: there is nothing new to write down.
      expect((await playThrough(id, { stars: ALL })).marks).toEqual([]);
    });

    it.each(SCENES)('%s: es corta, y después se compara con la vez pasada', async (id) => {
      const first = await playThrough(id);
      const last = { last: first.marks[0], goes: 1 };
      const { texts, marks, asked, events, won, again, restarted, seal } = await encore(id, last);
      expect(marks).toHaveLength(1);
      expect(texts.at(-1)).toBe(MARKS[id].compare(marks[0], last.last));
      expect(texts.length).toBeLessThan(first.texts.length);
      expect(asked.at(-1)).toEqual(['again']);
      expect(again).toBe('Otra vez');
      expect(restarted).toBe('hard');
      // There is nothing to win any more, and where the code is was told already.
      expect(won).toEqual([]);
      expect(events).not.toContain('cheer');
      expect(seal).toBeNull();
      expect(events).not.toContain('code');
    });

    it.each(SCENES)('%s: una idea por globo, en doce palabras', async (id) => {
      for (const last of [null, { last: 0, goes: 1 }, { last: 1, goes: 2 }]) {
        const goes = [
          await encore(id, last),
          await encore(id, last, NOT_QUITE[id]),
          await encore(id, last, { stars: ['solved', 'first'] }),
        ];
        for (const line of goes.flatMap(({ texts }) => texts)) {
          expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(12);
          expect(line, line).toMatch(/^[«¡¿\p{Lu}\d].*[.!?…]$/u);
        }
      }
    });

    it('en lo que no se congela, cada vez los mueve otro, y se cuentan los aciertos', async () => {
      const go = (goes: number, bet: string, pick: string) =>
        encore('fan', { last: 1, goes }, { bet, pick });
      const [one, two, three] = [
        await go(1, 'fan', 'width'),
        await go(2, 'drop', 'opacity'),
        await go(3, 'fan', 'none'),
      ];
      expect([one, two, three].map(({ marks }) => marks[0])).toEqual([2, 1, 0]);
      expect(one.events).toContain('clock CSS, fan JavaScript');
      expect(two.events).toContain('clock CSS, fan CSS');
      expect(three.events).toContain('clock JavaScript, fan JavaScript');
      // What was found out about them the first time isn't true any more.
      expect(one.events).not.toContain('fan: compositor');
      expect(one.events).toContain('width or transform');
      expect(two.events).toContain('opacity or left');
      // On a phone there is only one bubble: what it takes to answer is in the question itself.
      expect(one.texts).toContain('Si hay que repintar, me toca a mí. ¿Cuál se frena?');
      expect(one.texts.at(-1)).toBe('Acertaste las dos. La vez pasada, una.');
      expect(three.texts.at(-1)).toBe('No acertaste ninguna. La vez pasada, una.');
      // And the first time counts the same: what was bet, and who moves the sign.
      expect((await playThrough('fan', { bet: 'clock' })).marks).toEqual([2]);
      expect((await playThrough('fan', { bet: 'fan', mistakes: 1 })).marks).toEqual([0]);
    });

    it('con dos fotos, main te deja esperando por las que le tocan', async () => {
      const go = (who: string) => encore('prologue', { last: 2200, goes: 1 }, { who, taps: [3] });
      const [main, both, worker] = [await go('main'), await go('both'), await go('worker')];
      expect(main.asked[0]).toEqual(['main', 'both', 'worker']);
      const waits = [main, both, worker].map(({ marks }) => secs(marks[0]));
      expect(waits).toEqual(['2,4\xa0s', '1,2\xa0s', '0\xa0s']);
      expect(main.texts.at(-1)).toBe('Estuve 2,4\xa0s sin atenderte. La vez pasada, 2,2\xa0s.');
      expect(both.texts.at(-1)).toBe('Estuve 1,2\xa0s sin atenderte. La vez pasada, 2,2\xa0s.');
      expect(worker.texts.at(-1)).toBe(
        'Estuve siempre libre. La vez pasada te dejé 2,2\xa0s esperando.',
      );

      const photos = ({ orders }: { orders: unknown[] }) =>
        orders.map((order) => (order as PhotoOrder).job);
      expect(photos(main)).toEqual([]);
      // First he comes, with nothing to do, and only then he gets the one that is his.
      const [nothing, his] = photos(both);
      expect(nothing).toEqual({ picture: his.picture, passes: [] });
      expect(his).toMatchObject({ strips: STRIPS, ms: 1200 });
      // With both he does one after the other, on the same thread.
      const [one, other] = photos(worker);
      expect(one.picture).not.toBe(other.picture);
      // Each photo is painted again before he goes: in Firefox, his goes away with him.
      const itsEnd = ({ events }: { events: string[] }) =>
        events.filter((event) => ['keep', 'terminate'].includes(event));
      expect(itsEnd(both)).toEqual(['keep', 'terminate']);
      expect(itsEnd(worker)).toEqual(['keep', 'keep', 'terminate']);
    });

    it.each(['both', 'worker'])('si el worker no arranca se elige de nuevo: %s', async (who) => {
      const { asked, texts, marks } = await encore(
        'prologue',
        { last: 2200, goes: 1 },
        { who, workerBreaks: true },
      );
      expect(texts).toContain('Uy, no pude arrancar. Probemos de nuevo.');
      expect(asked.filter((ids) => ids.length === 3)).toHaveLength(2);
      expect(marks).toHaveLength(1);
    });

    it('si el worker se rompe a mitad, main ya soltó lo suyo cuando se elige de nuevo', async () => {
      const { events, marks } = await encore(
        'prologue',
        { last: 2200, goes: 1 },
        { who: 'both', workerBreaks: 2 },
      );
      const untilHeBroke = events.slice(0, events.indexOf('fumble'));
      expect(untilHeBroke.lastIndexOf('thaw')).toBeGreaterThan(untilHeBroke.indexOf('dropOnMain'));
      expect(marks).toHaveLength(1);
    });

    it('en Tic, tac para el reloj de quien tiene la caja; con otro worker, ninguno', async () => {
      const go = (who: string) => encore('counter', { last: 2200, goes: 1 }, { who });
      const [main, worker, other] = [await go('main'), await go('worker'), await go('other')];
      expect(main.asked[0]).toEqual(['main', 'worker', 'other']);
      const silences = [main, worker, other].map(({ marks }) => secs(marks[0]));
      expect(silences).toEqual(['2,2\xa0s', '2,2\xa0s', '0\xa0s']);
      expect(worker.texts).toContain('Paró mi reloj: yo también hago una cosa por vez.');
      expect(other.texts.at(-1)).toBe('Ningún reloj paró. La vez pasada, uno paró 2,2\xa0s.');
      // The one with the clock does it himself. The other one is new, and comes just for this.
      expect(worker.orders).toEqual([]);
      expect(other.orders).toHaveLength(1);
      expect(other.events).toContain('terminate');
      expect((await playThrough('counter')).marks.map(secs)).toEqual(['2,2\xa0s']);
    });

    it.each(['worker', 'other'])(
      'en Tic, tac, con una pausa en el medio no se habla de un reloj parejo: %s',
      async (who) => {
        const last = { last: 2200, goes: 1 };
        const { texts, marks } = await encore('counter', last, { who, rests: true });
        expect(marks).toEqual([]);
        expect(texts.at(-1)).toBe('Con la pausa, no pude medir los relojes.');
      },
    );

    it('si el que no arranca es el otro, no lo dice el que sigue con su reloj', async () => {
      const last = { last: 2200, goes: 1 };
      const { lines, marks } = await encore('counter', last, { who: 'other', workerBreaks: 1 });
      const [told] = lines.filter(({ text }) => text.startsWith('Uy'));
      expect(told).toMatchObject({
        who: 'main',
        text: 'Uy, el otro no arrancó. Probemos de nuevo.',
      });
      expect(marks).toEqual([0]);
    });

    it('en la fila se busca el corte más grueso que sostiene la raya, y se elige una vez', async () => {
      const stars: StarId[] = ['solved', 'first'];
      const go = (cut: string, player: Partial<Player> = {}) =>
        encore('queue', { last: 25, goes: 1 }, { stars, cuts: [cut], ...player });
      const [ten, twelve, more] = [await go('10'), await go('12'), await go('14')];
      for (const { asked } of [ten, twelve, more]) {
        expect(asked).toEqual([['10', '12', '14'], ['again']]);
      }
      expect([ten, twelve, more].map(({ won }) => won)).toEqual([[], ['hard'], []]);
      expect(ten.marks).toEqual([]); // it didn't hold the line: there is nothing to compare
      expect(ten.texts.at(-1)).toBe('Uno esperó 0,22\xa0s y pasó la raya.');
      expect(twelve.texts.at(-1)).toBe('¡Las tres! Alcanzó con 12 pedazos. Menos no se puede.');
      expect(more.texts.at(-1)).toBe('Alcanzó con 14 pedazos. ¿Y con menos?');

      // It goes by the cut: a slow computer doesn't take the star away.
      const slow = await go('12', { lag: 90 });
      expect(slow.won).toEqual(['hard']);
      expect(slow.texts.at(-1)).toBe('¡Las tres! Con 12 alcanza, aunque alguno esperó de más.');
    });
  });
});
