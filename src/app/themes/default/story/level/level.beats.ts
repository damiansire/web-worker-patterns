import { Picture, PICTURES } from '../../../../core/domain/workers/photo.pictures';
import type { Helper } from '../scene/scene';
import type { Mark } from '../story.save';
import type { Marks } from './level.marks';
import { AGAIN, Choice, Job, LevelPlay, MainWork, Next, Way, WorkerWork } from './level.play';

/**
 * What the levels have in common: it happens to you, you see the way out, and then another box
 * comes and you decide. When it is over, the code of what happened stays beside it. The talk goes
 * on by itself: on the way it only waits for you to let the box go.
 *
 * Being wrong doesn't close anything: you see what comes of it and you are asked again. The last star
 * is for the first answer, though, and whoever missed it has a rematch a touch away: another box.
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
  /**
   * Another box: who should have it? Resolves with the right answer. Gives the third star if it was
   * the first one: that is told to the play (`hit` and `miss`), that knows what is at stake.
   */
  chooses(play: LevelPlay): Promise<void>;
  /**
   * The rematch: one more box, that isn't the same one, and one answer. `go` counts them, from 0.
   * Gives the third star, too.
   */
  rematch(play: LevelPlay, go: number): Promise<void>;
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

/** The photos of a level, one per box. No two levels start with the same one. */
export const album =
  (first: number) =>
  (box: number): Picture =>
    PICTURES[(first + box) % PICTURES.length];

/** How long main has the box. Long enough to notice, and never more than 2.5 s. */
export const LONG_MS = 2200;
/** The second time it is only a reminder. */
export const SHORT_MS = 1200;
/** If nobody knocks on the door by then, main does. */
const KNOCK_MS = 7000;
/** Lets the box go. Touching the box itself does the same. */
const DROP: Choice = { id: 'drop', label: 'Soltar la caja', icon: 'box', who: 'main' };

/** Whoever missed the last box. Nothing was lost: main keeps the star for the rematch. */
const REMATCH: Next = { label: 'Revancha', way: 'rematch', star: true };
const KEPT = 'Te guardé una estrella: ¿vamos a la revancha?';
const STILL_KEPT = 'Te la sigo guardando. ¿Va otra?';

/** What there is to play next: whatever star is missing, or the short one for whoever has them all. */
function whatIsNext(play: LevelPlay, { missing, encore }: LevelScript): Next {
  if (!play.has('saw')) {
    return { label: AGAIN.label, way: 'touch', star: true, tells: missing, byTouch: true };
  }
  if (!play.has('knows')) return { ...REMATCH, tells: KEPT };
  return { label: encore.label, way: 'encore' };
}

/**
 * Plays a level. Whoever had already fixed it goes straight to what is missing. `go` counts the
 * rematches that came before this one.
 */
export async function playLevel(
  play: LevelPlay,
  level: LevelScript,
  way: Way = 'missing',
  go = 0,
): Promise<void> {
  if (way === 'encore') return playAgain(play, level.encore, level.goodbye);
  if (level.page) play.lay(level.page);
  if (way === 'rematch') return playRematch(play, level, go);
  if (way === 'touch') {
    await level.happens(play, true);
    play.mood('won');
    return play.goodbye(level.goodbye, whatIsNext(play, level));
  }
  const back = way === 'missing' && play.has('fixed');
  const asks = !back || !play.has('knows');
  /** Leaving after a wrong answer doesn't make the next one the first. */
  const erred = !play.has('knows') && play.erred();
  // Whoever comes back after one knows what that box was: the star is for another one.
  if (back && erred) return playRematch(play, level, go);
  if (back && play.has('saw')) level.known?.(play);
  if (!back) {
    await level.opening?.(play);
    await level.happens(play, false);
    await level.solved(play);
  } else if (!asks && !play.has('saw')) {
    // It is all there is left to do: main asks for it right away.
    play.show('main', level.missing);
    await play.ask({ ...AGAIN, star: true, byTouch: true });
    await level.happens(play, true);
  }
  if (asks) {
    play.playsFor(['knows'], erred ? 1 : 0);
    await level.chooses(play);
  }
  const mark = level.mark();
  if (mark !== null) play.leaveMark(mark);
  play.mood('won');
  play.showCode();
  await play.goodbye(level.goodbye, whatIsNext(play, level));
}

/** One more box, and one answer. Whoever misses it again is as welcome to the next one. */
async function playRematch(play: LevelPlay, level: LevelScript, go: number): Promise<void> {
  level.known?.(play);
  play.playsFor(['knows']);
  await level.rematch(play, go);
  play.mood('won');
  if (play.has('knows')) await play.goodbye(level.goodbye, whatIsNext(play, level));
  else await play.goodbye(STILL_KEPT, REMATCH);
}

/** One more, and how it went beside the last one. */
async function playAgain(play: LevelPlay, encore: Encore, goodbye: string): Promise<void> {
  const { last } = play;
  const mark = await encore.plays(play, last);
  if (mark !== null) play.leaveMark(mark);
  play.mood('won');
  await play.goodbye(
    mark === null ? (encore.unmeasured ?? goodbye) : encore.marks.compare(mark, last?.last ?? null),
    { label: AGAIN.label, way: 'encore' },
  );
}

/**
 * The box hangs over main until you let it go, and then it is his. This is the only wait of the
 * level: `again` skips it, because what brought you here was already it. That can be the first of the
 * touches: whoever is slow to get there is there by the time it falls. Resolves with what was
 * answered, too.
 */
export async function theBoxFalls(
  play: LevelPlay,
  {
    job,
    ask,
    choices = [DROP],
    again,
    ready = again ? '¡Ahí va! Seguí tocando.' : '¡Ahí va! Prepará el dedo.',
    note,
    before,
    silent,
  }: {
    job: Job;
    ask: string;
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

/** The worker is called. You can knock on the door; if you don't, main does. */
export async function callTheWorker(play: LevelPlay, ask: string): Promise<void> {
  play.show('main', ask);
  play.scene.invite(true);
  await play.invite(
    { id: 'knock', label: 'Golpear la puerta', icon: 'door', who: 'worker' },
    KNOCK_MS,
  );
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
export async function heDoesIt(play: LevelPlay, text: string): Promise<WorkerWork> {
  await play.scene.workerEnter();
  for (;;) {
    await play.hand();
    play.hit();
    // Main says it: over the worker's head there is a box, and no room for words.
    const told = play.say('main', play.bravo(text));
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

/** In the rematch you gave it to main: he leaves you waiting once more, and that's it. */
export async function leavesYouWaiting(play: LevelPlay): Promise<void> {
  await play.mainWorks({ ms: SHORT_MS, note: 'Main está ocupado otra vez.' });
  play.miss();
  const told = play.say('main', 'Uf, otra vez te dejé esperando.');
  await play.scene.thaw();
  await told;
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
