import { TimedCount } from '../../../../core/domain/workers/primes.worker.logic';
import { WorkerLike } from '../../../../core/domain/workers/worker-like';
import type { Scene } from '../scene/scene';
import { ScriptedScene } from '../story.levels';
import { StarId } from '../story.stars';
import type { PageParts } from './level.page';
import { LAMPS, LevelPlay, Line } from './level.play';
import { LEVEL_SCRIPTS, playLevel } from './level.scripts';

/** The limit main reaches in the tests, whatever the time he is given. */
const REACHED: TimedCount = { limit: 90_001, count: 8713 };

/** Who each of the last boxes is for, and who it isn't. */
const RIGHT: Record<ScriptedScene, string> = {
  prologue: 'worker',
  counter: 'main',
  queue: 'main',
  fan: 'css',
};
const WRONG: Record<ScriptedScene, string> = {
  prologue: 'main',
  counter: 'worker',
  queue: 'worker',
  fan: 'main',
};
const SCENES = Object.keys(RIGHT) as ScriptedScene[];

interface Player {
  /** Touches each time main has the box; the last one repeats. */
  taps: number[];
  /** How many times to give the last box to the wrong one. */
  mistakes: number;
  /** Whether to knock on the door, or to let main do it. */
  knocks: boolean;
  /** Stars from other days. */
  stars: StarId[];
  /** The first worker breaks. */
  workerBreaks: boolean;
  /** Another touch comes when main has just finished. */
  late: boolean;
}

/** Plays a level until its goodbye, with everything around it made of paper. */
async function playThrough(id: ScriptedScene, player: Partial<Player> = {}) {
  const { knocks = false, stars = [], workerBreaks = false, late = false } = player;
  const taps = [...(player.taps ?? [3])];
  let mistakes = player.mistakes ?? 0;
  const lines: Line[] = [];
  const asked: string[][] = [];
  const won: StarId[] = [];
  const events: string[] = [];
  const limits: number[] = [];
  let breaks = workerBreaks;
  let restarted = false;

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
        setTimeout(() => play.tick('worker', started + i * 500), i * 500);
      }
    },
    workerPaints: true,
    pause: () => undefined,
    retitle: () => events.push('retitle'),
    workerRetitles: () => {
      events.push('no-page');
      return Promise.resolve('ReferenceError: document is not defined');
    },
    spin: (by) => events.push(`spin ${by}`),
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
        if (name === 'dropOnMain') play.touch(performance.now(), { x: 470, y: 300 });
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
        limits.push((order as { limit: number }).limit);
        setTimeout(() => {
          if (breaks) {
            breaks = false;
            worker.onerror?.({ message: 'x', preventDefault: () => undefined } as ErrorEvent);
          } else {
            worker.onmessage?.({ data: { type: 'result', count: 4 } } as MessageEvent);
          }
        }, 400);
      },
      terminate: () => events.push('terminate'),
    };
    return worker;
  };

  const play: LevelPlay = new LevelPlay({
    scene,
    page,
    newWorker,
    work: (ms) => {
      expect(ms).toBeLessThanOrEqual(2500);
      const n = ms ? (taps.length > 1 ? taps.shift()! : taps[0]) : 0;
      // The clock of the test doesn't move meanwhile: the touches come from a little before.
      const now = performance.now();
      for (let i = n; i > 0; i--) play.touch(now - i * 200, { x: 470, y: 300 });
      // And one right after he finished, before he gets to say anything.
      if (late) setTimeout(() => play.touch(performance.now(), { x: 470, y: 300 }), 20);
      return REACHED;
    },
    has: (star) => stars.includes(star) || won.includes(star),
    win: (star) => won.push(star),
    mood: () => undefined,
    iceBreaks: () => events.push('ice breaks'),
    showCode: () => events.push('code'),
    restart: () => (restarted = true),
  });

  const level = LEVEL_SCRIPTS[id]();
  let over = false;
  const run = play.run((p) => playLevel(p, level)).then(() => (over = true));

  for (let i = 0; i < 3000 && !over; i++) {
    const line = play.line();
    if (line && lines.at(-1) !== line) lines.push(line);
    const ids = play.choices().map((c) => c.id);
    if (ids.length && (knocks || ids[0] !== 'knock')) {
      asked.push(ids);
      events.push(`ask ${ids.join('/')}`);
      play.choose(ids.length === 1 ? ids[0] : mistakes-- > 0 ? WRONG[id] : RIGHT[id]);
    }
    await vi.advanceTimersByTimeAsync(100);
  }
  await run;
  return {
    texts: lines.map((l) => l.text),
    asked,
    won,
    events,
    limits,
    restarted,
    goodbye: level.goodbye,
    missing: level.missing,
  };
}

describe('los guiones de los niveles', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it.each(SCENES)('%s: se juega de punta a punta y da las tres estrellas, en orden', async (id) => {
    const { won, texts, goodbye, restarted } = await playThrough(id);
    expect(won).toEqual(['saw', 'fixed', 'knows']);
    expect(texts.at(-1)).toBe(goodbye);
    expect(restarted).toBe(true); // "Otra vez", from there, starts it over
  });

  it.each(SCENES)(
    '%s: sólo espera a que sueltes la caja, y a tu respuesta del final',
    async (id) => {
      const { asked } = await playThrough(id);
      expect(asked.map((ids) => ids.length > 1 || ids[0])).toEqual(['drop', true, 'again']);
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
      await playThrough(id, { taps: [0, 4], knocks: true }),
    ];
    for (const line of new Set(goes.flatMap((go) => go.texts))) {
      expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(12);
      expect(line, 'starts and ends as a sentence').toMatch(/^[«¡¿\p{Lu}\d].*[.!?…]$/u);
      expect(line, 'main is busy, he is not frozen').not.toMatch(/congel/i);
      expect(line, 'no long dashes').not.toContain(String.fromCharCode(0x2014));
    }
  });

  it.each(SCENES)(
    '%s: errar no cierra nada: pasa de verdad y se vuelve a preguntar',
    async (id) => {
      const { won, asked } = await playThrough(id, { mistakes: 2 });
      expect(asked.filter((ids) => ids.length > 1)).toHaveLength(3);
      expect(won).toEqual(['saw', 'fixed', 'knows']);
    },
  );

  it.each(SCENES)(
    '%s: al volver con todo ganado, el código ya está y se puede jugar otra vez',
    async (id) => {
      const back = await playThrough(id, { stars: ['saw', 'fixed', 'knows'] });
      expect(back.texts).toEqual([back.goodbye]);
      expect(back.events).toEqual(['code', 'ask again']);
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

  it('sin tocar a main no hay primera estrella: la pide al final y se prueba con un toque', async () => {
    const { won, texts, missing } = await playThrough('prologue', { taps: [0, 2] });
    expect(texts).toContain('Volví. Con la caja puesta no me tocaste.');
    expect(texts).toContain(missing);
    expect(won).toEqual(['fixed', 'saw', 'knows']);
  });

  it('en la fila, sin tocar nada no hay de qué hablar: se prueba otra vez', async () => {
    const { won, texts } = await playThrough('queue', { taps: [0, 0, 5] });
    expect(texts.filter((t) => t.startsWith('No llegaste a tocarlo'))).toHaveLength(2);
    expect(texts).toContain('Volví. Tus 5 toques me esperaron en la bandeja.');
    expect(won).toEqual(['saw', 'fixed', 'knows']);
  });

  it.each(['prologue', 'queue', 'fan'] as const)(
    '%s: el worker cuenta hasta el mismo número al que llegó main',
    async (id) => {
      const { limits } = await playThrough(id);
      expect(limits[0]).toBe(REACHED.limit);
    },
  );

  it('si la última caja ya la hizo main, al worker le toca hacer lo mismo que hizo él', async () => {
    const { limits, texts } = await playThrough('prologue', { mistakes: 1 });
    expect(limits).toEqual([REACHED.limit, REACHED.limit]);
    expect(texts.join(' ')).not.toMatch(/igual de pesada/); // it is a lighter one
  });

  it('un toque de cuando main ya terminó no se cuenta como si lo hubiera hecho esperar', async () => {
    const { texts } = await playThrough('prologue', { taps: [0, 2], late: true });
    expect(texts).toContain('Volví. Con la caja puesta no me tocaste.');
    expect(texts).toContain('Volví. Me tocaste 2 veces y no te contesté.');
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

  it('los dos relojes no arrancan hasta que el worker está', async () => {
    const { asked, texts, won } = await playThrough('counter', { workerBreaks: true });
    expect(texts).toContain('Uy, no pude arrancar. Probemos de nuevo.');
    expect(asked.slice(0, 2)).toEqual([['again'], ['drop']]);
    expect(won).toEqual(['saw', 'fixed', 'knows']);
  });

  it('si golpeás la puerta entra enseguida; si no, golpea main', async () => {
    const knocked = await playThrough('prologue', { knocks: true });
    expect(knocked.asked).toContainEqual(['knock']);
    const knocks = (events: readonly string[]) => events.filter((event) => event === 'knock');
    expect(knocks(knocked.events)).toHaveLength(1);
    expect(knocks((await playThrough('prologue')).events)).toHaveLength(1);
  });
});
