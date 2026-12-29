import { Picture, PICTURES } from '../../../../core/domain/workers/photo.pictures';
import type { Helper } from '../scene/scene';
import { DOOR_NUDGES, Nudges } from '../story.nudge';
import type { Mark } from '../story.save';
import type { Marks } from './level.marks';
import { AGAIN, Choice, Job, LevelPlay, MainWork, WorkerWork } from './level.play';

/**
 * What the levels have in common: it happens to you, you see the way out, and then another box
 * comes and you decide. When it is over, the code of what happened stays beside it. The talk goes
 * on by itself until it is your turn: letting the box go, knocking at the door and choosing are
 * yours, and the level waits for as long as it takes.
 */
export interface LevelScript {
  /** The photo that is on the page before anything happens, also for whoever comes back. */
  page?: Picture;
  /** What is there, before anything happens. */
  opening?(play: LevelPlay): Promise<void>;
  /** The box falls on main. `again` goes straight to it. Gives the first star. */
  happens(play: LevelPlay, again: boolean): Promise<void>;
  /** The same box, and a way out of waiting for it. Gives the second star. */
  solved(play: LevelPlay): Promise<void>;
  /** Another box: who should have it? Resolves with the right answer. Gives the third star. */
  chooses(play: LevelPlay): Promise<void>;
  /** What main asks for when the first star is missing. */
  missing: string;
  /** What is left of the level. */
  goodbye: string;
  /** How everything is for whoever comes back once it was all found out. */
  known?(play: LevelPlay): void;
  /** How this first time went (`level.marks.ts`): the next one is compared with it. */
  mark(): number | null;
  encore: Encore;
}

/**
 * The level for whoever has all of it: one try at something else, short, and with something that
 * can go better than the last time. None of it is about being quick.
 */
export interface Encore {
  /** The button that brings it says what is different. */
  label: string;
  marks: Marks;
  /** Resolves with how it went, or with null if there is nothing to write down. */
  plays(play: LevelPlay, last: Mark | null): Promise<number | null>;
  /** What main says when that is because it couldn't be measured. */
  unmeasured?: string;
}

/** From what is missing, whole again, or the short one for whoever has it all. */
export type Way = 'missing' | 'whole' | 'encore';

/** The photos of a level, one per box. No two levels start with the same one. */
export const album =
  (first: number) =>
  (box: number): Picture =>
    PICTURES[(first + box) % PICTURES.length];

/** How long main has the box. Long enough to notice, and never more than 2.5 s. */
export const LONG_MS = 2200;
/** The second time it is only a reminder. */
export const SHORT_MS = 1200;
/** Lets the box go. Touching the box itself does the same. */
const DROP: Choice = { id: 'drop', label: 'Soltar la caja', icon: 'box', who: 'main' };

/** Plays a level. Whoever had already fixed it goes straight to what is missing. */
export async function playLevel(
  play: LevelPlay,
  level: LevelScript,
  way: Way = 'missing',
): Promise<void> {
  if (way === 'encore') return playAgain(play, level.encore, level.goodbye);
  if (level.page) play.lay(level.page);
  const known = way === 'missing' && play.has('fixed');
  let chose = known && play.has('knows');
  if (known && play.has('saw')) level.known?.(play);
  if (!known) {
    await level.opening?.(play);
    await level.happens(play, false);
    await level.solved(play);
    // Whoever never touched main has something to decide, too.
    await level.chooses(play);
    chose = true;
  }
  while (!chose || !play.has('saw')) {
    if (!play.has('saw')) {
      play.show('main', level.missing);
      await play.ask({ ...AGAIN, star: true, byTouch: true });
      await level.happens(play, true);
      continue;
    }
    await level.chooses(play);
    chose = true;
  }
  const mark = level.mark();
  if (mark !== null) play.leaveMark(mark);
  play.mood('won');
  play.showCode();
  await play.goodbye(level.goodbye, level.encore.label);
}

/** One more, and how it went beside the last one. */
async function playAgain(play: LevelPlay, encore: Encore, goodbye: string): Promise<void> {
  const { last } = play;
  const mark = await encore.plays(play, last);
  if (mark !== null) play.leaveMark(mark);
  play.mood('won');
  await play.goodbye(
    mark === null ? (encore.unmeasured ?? goodbye) : encore.marks.compare(mark, last?.last ?? null),
  );
}

/**
 * The box hangs over main until you let it go, and then it is his. `again` doesn't wait: what brought
 * you here was already it. That can be the first of the touches: whoever is slow to get there is there
 * by the time it falls. Resolves with what was answered, too.
 */
export async function theBoxFalls(
  play: LevelPlay,
  {
    job,
    ask,
    nudges,
    choices = [{ ...DROP, nudges }],
    again,
    ready = again ? '¡Ahí va! Seguí tocando.' : '¡Ahí va! Prepará el dedo.',
    note,
    before,
    silent,
  }: {
    job: Job;
    ask: string;
    /** What he says if you take long to let it go. */
    nudges?: Nudges;
    /** Any of them lets the box go. */
    choices?: readonly Choice[];
    ready?: string;
    note: string;
    /** What has to be going when it falls. */
    before?: () => Promise<void>;
    again: boolean;
    /** Nothing at all moves meanwhile. */
    silent?: boolean;
  },
): Promise<MainWork & { answer: string }> {
  play.hang(job);
  let answer = DROP.id;
  if (!again) {
    play.show('main', ask);
    answer = await play.ask(...choices);
  }
  play.show('main', ready);
  await (before?.() ?? play.wait(again ? 1400 : 1000));
  return { ...(await play.mainWorks({ ms: LONG_MS, note, silent })), answer };
}

/** The door calls, and nobody comes out until you knock: with the button, or on the door itself. */
export async function callTheWorker(play: LevelPlay, ask: string): Promise<void> {
  play.show('main', ask);
  play.scene.invite(true);
  await play.ask({
    id: 'knock',
    label: 'Golpear la puerta',
    icon: 'door',
    who: 'worker',
    nudges: DOOR_NUDGES,
  });
  play.scene.knock();
  play.scene.invite(false);
  await play.wait(450);
  play.mood('worker');
  await play.scene.workerEnter();
}

/** The worker takes the same box main had and does it, on his own thread. */
export async function theWorkerDoesIt(
  play: LevelPlay,
  meanwhile: string,
): Promise<Extract<WorkerWork, { ms: number }>> {
  for (;;) {
    play.show('main', meanwhile);
    await play.hand();
    const work = await play.workerWorks(LONG_MS);
    if ('ms' in work) {
      await play.scene.deliver(work.answer);
      play.mood('main');
      return work;
    }
    await play.scene.fumble();
    await tryAnother(play);
  }
}

/** Another box hangs over main: who does it? */
export const WHO: readonly Choice[] = [
  { id: 'main', label: 'Main', who: 'main' },
  { id: 'worker', label: 'Un worker', who: 'worker' },
];
/** Time to see what main left done, before another box comes. */
export const LOOK_MS = 1100;

/**
 * You gave it to the worker, and that was the right answer: the star comes before the work. So if he
 * breaks nobody has to call another one, and the box can also be left like that.
 */
export async function heDoesIt(play: LevelPlay, bravo: string): Promise<WorkerWork> {
  await play.scene.workerEnter();
  for (;;) {
    await play.hand();
    play.win('knows');
    // Main says it: over the worker's head there is a box, and no room for words.
    const told = play.say('main', bravo);
    const work = await play.workerWorks(SHORT_MS);
    if ('ms' in work) {
      await play.scene.deliver(work.answer);
      play.scene.celebrate('worker');
      await told;
      return work;
    }
    await play.scene.fumble();
    await told;
    play.show('worker', 'Uy, no pude arrancar. ¿Probamos de nuevo?');
    if ((await play.ask(AGAIN, { id: 'skip', label: 'Seguir' })) === 'skip') return work;
  }
}

/** It is over: the worker goes back in while main is still telling it. */
export async function heLeaves(play: LevelPlay, text: string): Promise<void> {
  const told = play.say('main', text);
  await play.wait(LOOK_MS);
  await Promise.all([told, play.scene.workerLeave()]);
}

/** The script of the worker didn't arrive, or it broke. Nobody pretends that it did. */
export async function tryAnother(play: LevelPlay, who: Helper = 'worker'): Promise<void> {
  if (who === 'worker') play.show('worker', 'Uy, no pude arrancar. Probemos de nuevo.');
  // The other one has no bubble of his own, and the one who has it did start.
  else play.show('main', 'Uy, el otro no arrancó. Probemos de nuevo.');
  await play.ask(AGAIN);
}
