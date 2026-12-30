import { PhotoJob, PhotoOrder, STRIPS } from '../../../../core/domain/workers/photo.worker.logic';
import { WorkerLike } from '../../../../core/domain/workers/worker-like';
import type { Scene } from '../scene/scene';
import { ScriptedScene } from '../story.levels';
import type { Mark } from '../story.save';
import { StarId } from '../story.stars';
import { LAMPS, secs } from '../story.taps';
import { MARKS } from './level.marks';
import type { PageParts } from './level.page';
import { LevelPlay, Line, Way } from './level.play';
import { LEVEL_SCRIPTS, playLevel } from './level.scripts';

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
/** The second time there are three to choose from in some of them, and this is the one that does it. */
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
  /** What to do when there was nothing to see: `again` or `skip`. */
  gaveUp: boolean;
  /** Whether to knock on the door, or to let main do it. */
  knocks: boolean;
  /** Stars from other days. */
  stars: StarId[];
  /** And the last question answered wrong. */
  erred: boolean;
  /** Reads all there is to read at the end before pressing anything. */
  patient: boolean;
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
  /** Whole, just the box, one more, or the short one for whoever has it all; and how it went the last time. */
  way: Way;
  last: Mark | null;
  /** How many rematches there were before. */
  go: number;
}

/** Main schedules the music this far ahead: away for longer than that, and it is cut. */
const MUSIC_AHEAD_MS = 160;

/** Plays a level until its goodbye, with everything around it made of paper. */
async function playThrough(id: ScriptedScene, player: Partial<Player> = {}) {
  const { knocks = false, stars = [], workerBreaks = false, late = false, early = true } = player;
  const taps = [...(player.taps ?? [3])];
  const cuts = [...(player.cuts ?? ['25'])];
  const marks: number[] = [];
  let mistakes = player.mistakes ?? 0;
  let rests = player.rests ?? false;
  let inPieces = 0;
  let musicCuts = 0;
  const lines: Line[] = [];
  const asked: string[][] = [];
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
    blocked += ms;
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
    erred: () => player.erred ?? false,
    err: () => events.push('wrong'),
    has: (star) => stars.includes(star) || won.includes(star),
    win: (star) => won.push(star),
    mood: () => undefined,
    musicCuts: () => (player.sound ? musicCuts : null),
    iceBreaks: () => events.push('ice breaks'),
    hatchOpens: () => events.push('hatch'),
    showCode: () => events.push('code'),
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
    const reads = player.patient && play.told() && play.reading();
    if (ids.length && !play.unread() && !reads && (knocks || ids[0] !== 'knock')) {
      asked.push(ids);
      events.push(`ask ${ids.join('/')}`);
      if (ids.length === 1) play.choose(ids[0]);
      else if (ids.includes('skip')) play.choose(player.gaveUp ? 'skip' : 'again');
      else if (ids.every(Number)) play.choose(cuts.length > 1 ? cuts.shift()! : cuts[0]);
      else if (ids.includes('strip')) play.choose(player.bet ?? 'clock');
      else if (ids.includes('none')) play.choose(player.pick ?? 'none');
      else if (ids.length === 3) play.choose(player.who ?? BEST[id]!);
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
    won,
    events,
    orders,
    marks,
    again,
    restarted,
    stuck,
    cameOut,
    sheets: play.sheets(),
    goodbye: level.goodbye,
    missing: level.missing,
  };
}

/** How long the page was blocked in a test: time that passed without any timer running. */
let blocked = 0;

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

  it.each(SCENES)('%s: se juega de punta a punta y da las tres estrellas, en orden', async (id) => {
    const { won, texts, goodbye, restarted } = await playThrough(id);
    expect(won).toEqual(['saw', 'fixed', 'knows']);
    expect(texts.at(-1)).toBe(goodbye);
    expect(restarted).toBe('encore'); // "Otra vez", from there, brings the short one
  });

  it.each(SCENES)(
    '%s: sólo espera a que sueltes la caja, y a tu respuesta del final',
    async (id) => {
      const { asked } = await playThrough(id);
      const waits = asked.map((ids) => ids.length > 1 || ids[0]);
      // In the queue the scissors are yours, too; and with the fan, a bet lets the box go.
      if (id === 'queue') expect(waits).toEqual(['drop', true, true, 'again']);
      else if (id === 'fan') expect(waits).toEqual([true, true, 'again']);
      else expect(waits).toEqual(['drop', true, 'again']);
    },
  );

  it.each(SCENES)('%s: el código llega entero, cuando ya pasó todo', async (id) => {
    const { events } = await playThrough(id);
    expect(events.filter((e) => e === 'code')).toHaveLength(1);
    expect(events.slice(events.indexOf('code') + 1)).toEqual(['ask again']);
  });

  it.each(SCENES)('%s: una idea por globo, en doce palabras', async (id) => {
    const goes = [
      await playThrough(id),
      await playThrough(id, { taps: [1], mistakes: 1 }),
      await playThrough(id, { taps: [0, 4], knocks: true, tapsInPieces: 0, cuts: ['4', '100'] }),
      await playThrough(id, { taps: [4], cuts: ['4', '25'] }),
      await playThrough(id, { bet: 'fan', slides: true }),
      await playThrough(id, { bet: 'strip' }),
      await playThrough(id, { bet: 'drop' }),
      await playThrough(id, { sound: true }),
      await playThrough(id, { sound: true, slides: true }),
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
      const { won, asked, texts, goodbye, again, restarted, events } = await playThrough(id, {
        mistakes: 2,
      });
      expect(asked.filter((ids) => ids.includes(RIGHT[id]))).toHaveLength(3);
      // The last star is for the first answer. The level ends the same, with its code and all.
      expect(won).toEqual(['saw', 'fixed']);
      expect(events).toContain('code');
      expect(texts.at(-1)).toBe(goodbye);
      expect([again, restarted]).toEqual(['Revancha', 'rematch']);
    },
  );

  describe('la revancha', () => {
    const rematch = (id: ScriptedScene, player: Partial<Player> = {}) =>
      playThrough(id, { stars: ['saw', 'fixed'], ...player, way: 'rematch' });

    it.each(SCENES)('%s: es una caja sola, que no es la misma, y da la estrella', async (id) => {
      const question = async (go: number) => {
        const { won, texts, asked, goodbye, restarted } = await rematch(id, { go });
        expect(won).toEqual(['knows']);
        expect(asked).toHaveLength(2); // who, and what to play next
        expect(texts.at(-1)).toBe(goodbye);
        expect(restarted).toBe('encore');
        return texts[0];
      };
      const first = await playThrough(id, { mistakes: 1 });
      expect(first.texts).not.toContain(await question(0));
      await question(1);
    });

    it.each(SCENES)('%s: quien se fue después de errar vuelve a otra caja', async (id) => {
      expect((await playThrough(id)).events).not.toContain('wrong');
      expect((await playThrough(id, { mistakes: 1 })).events).toContain('wrong');
      // Wherever it was left: the level may not have got to its end.
      const { won, texts } = await playThrough(id, { stars: ['saw', 'fixed'], erred: true });
      expect(texts[0]).toBe((await rematch(id)).texts[0]);
      expect(won).toEqual(['knows']);
    });

    it.each(SCENES)('%s: empezar el nivel de nuevo no la vuelve a hacer la primera', async (id) => {
      const stars: StarId[] = ['saw', 'fixed'];
      const { won, texts, again } = await playThrough(id, { stars, erred: true, way: 'whole' });
      expect(won).toEqual([]);
      expect(texts.some((text) => text.startsWith('¡Ahora sí!'))).toBe(true);
      expect(again).toBe('Revancha');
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
    '%s: al volver con todo ganado, el código ya está y se puede jugar otra vez',
    async (id) => {
      const back = await playThrough(id, { stars: ['saw', 'fixed', 'knows'] });
      expect(back.texts).toEqual([back.goodbye]);
      expect(back.events.slice(-2)).toEqual(['code', 'ask again']);
      // Nothing happens again: at most, who moves each thing is already there.
      expect(back.events.slice(0, -2)).toEqual(id === 'fan' ? WHOSE : []);
      expect(back.won).toEqual([]);
    },
  );

  it.each(SCENES)('%s: la última estrella se pide sin repetir lo demás', async (id) => {
    const { won, asked } = await playThrough(id, { stars: ['saw', 'fixed'] });
    expect(won).toEqual(['knows']);
    expect(asked[0]).toHaveLength(2);
  });

  it.each(['prologue', 'counter', 'fan'] as const)(
    '%s: a quien ya lo arregló sólo se le pide verlo, con un toque',
    async (id) => {
      const { won, asked, texts, missing } = await playThrough(id, {
        stars: ['fixed', 'knows'],
      });
      expect(texts[0]).toBe(missing);
      expect(asked.slice(0, 1)).toEqual([['again']]); // and the box falls: no more buttons
      expect(asked.filter((ids) => ids[0] !== 'again')).toEqual([]);
      expect(won).toEqual(['saw']);
    },
  );

  it.each([
    ['prologue', 'Volví. Con la caja puesta no me tocaste.'],
    ['queue', 'La bandeja quedó vacía: nadie tuvo que esperarme.'],
  ] as const)(
    '%s: sin tocar a main se llega igual al final, y recién ahí pide la primera estrella',
    async (id, told) => {
      const { won, texts, events, goodbye, missing, again, restarted } = await playThrough(id, {
        taps: [0],
        tapsInPieces: 0,
        early: false,
        gaveUp: true,
        patient: true,
      });
      expect(texts).toContain(told);
      expect(won).toEqual(['fixed', 'knows']);
      expect(events).toContain('code');
      expect(texts.slice(-2)).toEqual([goodbye, missing]);
      expect([again, restarted]).toEqual(['Otra vez', 'touch']);
    },
  );

  it.each(['prologue', 'queue'] as const)(
    '%s: esa vuelta es sólo la caja, y con tocar alcanza',
    async (id) => {
      const { won, asked, texts, goodbye, restarted } = await playThrough(id, {
        way: 'touch',
        stars: ['fixed', 'knows'],
        taps: [2],
      });
      expect(asked).toEqual([['again']]); // what comes after it: the box falls by itself
      expect(won).toEqual(['saw']);
      expect(texts.at(-1)).toBe(goodbye);
      expect(restarted).toBe('encore');
      // With the last question missed as well, first this one and then the rematch.
      const more = await playThrough(id, { way: 'touch', stars: ['fixed'], taps: [2] });
      expect(more.restarted).toBe('rematch');
    },
  );

  it('quien no llega a tocarlo tampoco la segunda vez se la lleva: ya lo vio', async () => {
    const { won, texts } = await playThrough('prologue', {
      way: 'touch',
      stars: ['fixed', 'knows'],
      taps: [0],
    });
    expect(texts).toContain('Volví. Ya lo viste dos veces: la estrella es tuya.');
    expect(won).toEqual(['saw']);
  });

  it('a quien lo tocó antes de que cayera la caja no le dice que no lo tocó', async () => {
    const { texts } = await playThrough('prologue', { taps: [0] });
    expect(texts).toContain('Volví. Me tocaste antes de la caja, y te contesté.');
  });

  it('en la fila, sin tocar nada no hay de qué hablar: se prueba otra vez', async () => {
    const { won, texts } = await playThrough('queue', { taps: [0, 0, 5] });
    expect(texts.filter((t) => t.startsWith('No llegaste'))).toHaveLength(2);
    expect(texts).toContain('Volví. Tus 5 toques me esperaron en la bandeja, en orden.');
    expect(won).toEqual(['saw', 'fixed', 'knows']);
  });

  it('en la fila, a quien no quiere tocar no se lo encierra: ve el resto igual', async () => {
    const never = { taps: [0], gaveUp: true, tapsInPieces: 0 };
    const { won, asked } = await playThrough('queue', never);
    expect(asked.slice(0, 3)).toEqual([['drop'], ['again', 'skip'], ['4', '25', '100']]);
    expect(won).toEqual(['fixed', 'knows']);
    // The first star is for touching, and going back for it doesn't lock anybody in, either.
    const back = await playThrough('queue', { ...never, stars: ['fixed', 'knows'], way: 'touch' });
    expect(back.asked).toEqual([['again', 'skip'], ['again']]);
    expect([back.won, back.restarted]).toEqual([[], 'touch']);
    const cutting = await playThrough('queue', { ...never, tapsInPieces: 3 });
    expect(cutting.won, 'he has the box in pieces, too').toEqual(['saw', 'fixed', 'knows']);
  });

  it('si los pedazos son muy largos la raya se pasa, y quedan los cortes más finos', async () => {
    const { asked, texts, won } = await playThrough('queue', { cuts: ['4', '25'] });
    expect(asked.filter((ids) => ids.includes('100'))).toEqual([
      ['4', '25', '100'],
      ['25', '100'],
    ]);
    expect(texts).toContain('Uno esperó 0,6\xa0s y pasó la raya. ¿En cuántos pedazos?');
    expect(texts).toContain('Ninguno pasó la raya, y parar 24 veces casi no costó.');
    expect(won).toEqual(['saw', 'fixed', 'knows']);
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
    expect(won).toEqual(['saw', 'fixed', 'knows']);
  });

  it.each([
    ['prologue', 2],
    ['queue', 1],
  ] as const)(
    '%s: si no arranca con la última caja, la estrella ya está: viene otro, o queda así',
    async (id, order) => {
      const go = (gaveUp: boolean) => playThrough(id, { workerBreaks: order, gaveUp });
      const [again, skip] = [await go(false), await go(true)];
      for (const { texts, won, asked, goodbye } of [again, skip]) {
        expect(texts).toContain('Uy, no pude arrancar. ¿Probamos de nuevo?');
        expect(won).toEqual(['saw', 'fixed', 'knows']);
        expect(asked.filter((ids) => ids.includes('skip'))).toEqual([['again', 'skip']]);
        expect(texts.at(-1)).toBe(goodbye);
      }
      const dones = [again, skip].map(({ events }) => events.filter((e) => e === 'deliver').length);
      expect(dones[0]).toBe(dones[1] + 1);
    },
  );

  it('los dos relojes no arrancan hasta que el worker está', async () => {
    const { asked, texts, won } = await playThrough('counter', { workerBreaks: true });
    expect(texts).toContain('Uy, no pude arrancar. Probemos de nuevo.');
    expect(asked.slice(0, 2)).toEqual([['again'], ['drop']]);
    expect(won).toEqual(['saw', 'fixed', 'knows']);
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
    ['fan', 'Se frenó mi reloj y lo demás siguió. ¿Quién lo movía?'],
    ['strip', 'Se frenó mi reloj y lo demás siguió. ¿Quién lo movía?'],
    ['drop', 'Se frenó mi reloj y lo demás siguió. ¿Quién lo movía?'],
  ])('se apuesta antes de verlo, y errar no saca nada: %s', async (bet, told) => {
    const { texts, asked, won } = await playThrough('fan', { bet });
    expect(asked[0]).toEqual(['clock', 'fan', 'strip', 'drop']);
    expect(texts).toContain(told);
    expect(won).toEqual(['saw', 'fixed', 'knows']);
  });

  it('el compositor sale recién cuando main pregunta quién movía lo que no se frenó', async () => {
    const still = await playThrough('fan');
    expect(still.cameOut).toBe('¡Le diste! Se frenó mi reloj. ¿Quién movía lo demás?');
    expect(still.events.filter((event) => event.includes(': '))).toEqual(WHOSE);
    expect(still.events.filter((event) => event === 'hatch')).toHaveLength(1);
    // Only to whoever slid it with main busy: it followed them.
    const slid = await playThrough('fan', { slides: true, bet: 'fan' });
    expect(slid.cameOut).toBe('Se frenó mi reloj y la tira te siguió. ¿Quién la movía?');
    for (const id of SCENES.slice(0, -1)) {
      expect((await playThrough(id)).cameOut, id).toBeUndefined();
    }
  });

  it('su manivela gira mientras algo suyo se mueve, y nada más', async () => {
    const { stuck } = await playThrough('fan', { mistakes: 1 });
    expect(stuck.map(({ cranks }) => cranks)).toEqual([true, false, true]);
  });

  it('a quien vuelve por la última estrella, el compositor ya lo espera afuera', async () => {
    const { cameOut, events, asked } = await playThrough('fan', { stars: ['saw', 'fixed'] });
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

  it('si golpeás la puerta entra enseguida; si no, golpea main', async () => {
    const knocked = await playThrough('prologue', { knocks: true });
    expect(knocked.asked).toContainEqual(['knock']);
    const knocks = (events: readonly string[]) => events.filter((event) => event === 'knock');
    expect(knocks(knocked.events)).toHaveLength(1);
    expect(knocks((await playThrough('prologue')).events)).toHaveLength(1);
  });

  // On a page with nothing on it, the level looks broken.
  it.each(['prologue', 'queue'] as const)('%s: quien vuelve encuentra una foto', async (id) => {
    const { sheets } = await playThrough(id, { stars: ['saw', 'fixed', 'knows'] });
    expect(sheets).toMatchObject([{ job: LEVEL_SCRIPTS[id]().page, by: null }]);
  });

  describe('la segunda vez', () => {
    const ALL: StarId[] = ['saw', 'fixed', 'knows'];
    /** How every level can go, the last time and now. */
    const encore = (id: ScriptedScene, last: Mark | null, player: Partial<Player> = {}) =>
      playThrough(id, { cuts: ['14'], ...player, stars: ALL, way: 'encore', last });

    it.each(SCENES)('%s: el botón dice qué cambia, y la primera deja su marca', async (id) => {
      const first = await playThrough(id);
      expect(first.marks).toHaveLength(1);
      expect(first.again).toMatch(/^Otra vez.+/);
      // Whoever comes back with all of it played nothing: there is nothing new to write down.
      expect((await playThrough(id, { stars: ALL })).marks).toEqual([]);
    });

    it.each(SCENES)('%s: es corta, y termina con lo de ahora y lo de antes', async (id) => {
      const first = await playThrough(id);
      const last = { last: first.marks[0], goes: 1 };
      const { texts, marks, asked, events, won, again, restarted } = await encore(id, last);
      expect(marks).toHaveLength(1);
      expect(texts.at(-1)).toBe(MARKS[id].compare(marks[0], last.last));
      expect(texts.length).toBeLessThan(first.texts.length);
      expect(asked.at(-1)).toEqual(['again']);
      expect(again).toBe('Otra vez');
      expect(restarted).toBe('encore');
      // There is nothing to win any more, and the code was already there.
      expect(won).toEqual([]);
      expect(events).not.toContain('code');
    });

    it.each(SCENES)('%s: una idea por globo, en doce palabras', async (id) => {
      for (const last of [null, { last: 0, goes: 1 }, { last: 1, goes: 2 }]) {
        const { texts } = await encore(id, last);
        for (const line of texts) {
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
      expect(one.events).toContain('width or transform');
      expect(two.events).toContain('opacity or left');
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
        expect(texts.at(-1)).toBe('Con la pausa en el medio, no pude medir los relojes.');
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

    it('en la fila se busca el corte más grueso que sostiene la raya', async () => {
      const go = await encore('queue', { last: 25, goes: 1 }, { cuts: ['8', '14'] });
      expect(go.asked).toEqual([['8', '14', '50'], ['14', '50'], ['again']]);
      expect(go.marks).toEqual([14]);
      const next = await encore('queue', { last: 14, goes: 2 }, { cuts: ['12'] });
      expect(next.asked[0]).toEqual(['10', '12', '14']);
      expect(next.marks).toEqual([12]);
      expect(next.texts.at(-1)).toBe(
        'Alcanzó con 12 pedazos. La vez pasada, 14. Menos no se puede.',
      );
    });
  });
});
