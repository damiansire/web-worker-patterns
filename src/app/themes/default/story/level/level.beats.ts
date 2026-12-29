import { Picture, PICTURES } from '../../../../core/domain/workers/photo.pictures';
import type { Helper } from '../scene/scene';
import { DOOR_NUDGES, Nudges } from '../story.nudge';
import type { Marks } from './level.marks';
import { AGAIN, Choice, Job, LevelPlay, MainWork, Next, Seal, Way, WorkerWork } from './level.play';

/**
 * What the levels have in common: it happens to you, you see the way out, and then another box
 * comes and you decide. When it is over everybody is happy, and main says where the code of what
 * happened is, for whoever wants it. The talk goes on by itself until it is your turn: letting the
 * box go, knocking at the door and choosing are yours, and the level waits for as long as it takes.
 *
 * No star is for looking on. Being wrong doesn't close anything: you see what comes of it and you are
 * asked again. But one of the stars is for the first answer, and whoever missed it has a rematch a
 * touch away: another box. The last one is in the hard round, that comes after.
 */
export interface LevelScript {
  /** The photo that is on the page before anything happens, also for whoever comes back. */
  page?: Picture;
  /** What is there, before anything happens. */
  opening?(play: LevelPlay): Promise<void>;
  /** The box falls on main. */
  happens(play: LevelPlay): Promise<void>;
  /** The same box, and a way out of waiting for it. */
  solved(play: LevelPlay): Promise<void>;
  /**
   * Another box: who should have it? Resolves with the right answer. Each one is told to the play
   * (`hit` and `miss`), that knows which stars are at stake.
   */
  chooses(play: LevelPlay): Promise<void>;
  /**
   * The rematch: one more box, that isn't the same one, and one answer. `go` counts them, from 0.
   */
  rematch(play: LevelPlay, go: number): Promise<void>;
  /** What is left of the level, in a few words: it falls on a stamp when it is won. */
  seal: Seal['words'];
  /** What main says meanwhile, about what is on the screen: the idea is on the stamp. */
  bravo: string;
  /** Then, what there is to see in its code, that nobody opens for you. */
  code: string;
  /** What is left of the level, as he says it to whoever plays again and gets nowhere new. */
  goodbye: string;
  /** How everything is for whoever comes back once it was all found out: as it was left. */
  known?(play: LevelPlay): void;
  /** How this first time went (`level.marks.ts`): the next one is compared with it. */
  mark(): number | null;
  hard: HardRound;
}

/**
 * One try at something else, short, with the same idea in a place where it takes some thinking. For
 * whoever has its star already it is still there, to be compared with the last time. None of it is
 * about being quick.
 */
export interface HardRound {
  /** What there is in it, in a few words: they go in its button. */
  label: string;
  /** And as main says it: "Queda la difícil: …". */
  teaser: string;
  marks: Marks;
  /** `turn` counts the ones that were ever played, from 0: each one brings something else. */
  plays(play: LevelPlay, turn: number): Promise<Outcome>;
}

/** How a hard round went. */
export interface Outcome {
  /** There was nothing better to do: it is up to what was answered, and not to the clock. */
  best: boolean;
  /** What is written down, to be compared the next time. Null if there is nothing to compare. */
  mark: number | null;
  /** What main says of it, if it isn't just the mark. */
  tells?: string;
}

/** The photos of a level, one per box. No two levels start with the same one. */
export const album =
  (first: number) =>
  (box: number): Picture =>
    PICTURES[(first + box) % PICTURES.length];

/** What main says to whoever comes back and has nothing left to win. */
export const BACK = '¡Volviste! Acá sigue tu sello.';

/** How long main has the box. Long enough to notice, and never more than 2.5 s. */
export const LONG_MS = 2200;
/** The second time it is only a reminder. */
export const SHORT_MS = 1200;
/** Lets the box go. Touching the box itself does the same. */
const DROP: Choice = { id: 'drop', label: 'Soltar la caja', icon: 'box', who: 'main' };

/** Whoever missed the last box. Nothing was lost: main keeps the star for the rematch. */
const REMATCH: Next = { label: 'Revancha', way: 'rematch', star: true };
const KEPT = 'Te guardé una estrella: ¿vamos a la revancha?';
const STILL_KEPT = 'Te la sigo guardando. ¿Va otra?';

/** What there is to play next: whatever star is missing, or the same hard round once more. */
function whatIsNext(play: LevelPlay, { hard }: LevelScript): Next {
  if (!play.has('first')) return { ...REMATCH, tells: KEPT };
  if (play.has('hard')) return { label: `Otra vez, ${hard.label}`, way: 'hard' };
  return {
    label: `La difícil: ${hard.label}`,
    way: 'hard',
    star: true,
    tells: `Queda la difícil: ${hard.teaser}`,
  };
}

/**
 * Plays a level. Whoever had already solved it goes straight to what is missing. `go` counts the
 * rematches that came before this one.
 */
export async function playLevel(
  play: LevelPlay,
  level: LevelScript,
  way: Way = 'missing',
  go = 0,
): Promise<void> {
  if (level.page) play.lay(level.page);
  const back = way === 'missing' && play.has('solved');
  if (way === 'rematch' || (back && !play.has('first'))) return playRematch(play, level, go);
  if (way === 'hard' || (back && !play.has('hard'))) return playHard(play, level);
  if (back) {
    level.known?.(play);
    return isOver(play, level, true);
  }
  // Whoever left once the way out was seen comes back to the question.
  if (way === 'missing' && play.reached()) level.known?.(play);
  else {
    await level.opening?.(play);
    await level.happens(play);
    await level.solved(play);
    play.reach();
  }
  // Leaving after a wrong answer doesn't make the next one the first.
  const erred = !play.has('first') && play.erred();
  play.playsFor(['solved', 'first'], erred ? 1 : 0);
  await level.chooses(play);
  const mark = level.mark();
  if (mark !== null) play.leaveMark(mark);
  await isOver(play, level);
}

/** The level is over: everybody celebrates, main says where the code is, and what there is to play next. */
async function isOver(play: LevelPlay, level: LevelScript, back = false): Promise<void> {
  play.mood('won');
  play.stamp(level.seal, !back);
  // Whoever comes back was already told where the code is.
  const code = back ? undefined : level.code;
  await play.goodbye(back ? BACK : level.bravo, whatIsNext(play, level), code);
}

/** One more box, and one answer. Whoever misses it again is as welcome to the next one. */
async function playRematch(play: LevelPlay, level: LevelScript, go: number): Promise<void> {
  level.known?.(play);
  play.playsFor(['first']);
  await level.rematch(play, go);
  play.mood('won');
  if (play.has('first')) await play.goodbye(level.goodbye, whatIsNext(play, level));
  else await play.goodbye(STILL_KEPT, REMATCH);
}

/** The hard round, and how it went. With its star won, beside the last time. */
async function playHard(play: LevelPlay, { hard, goodbye }: LevelScript): Promise<void> {
  const { last } = play;
  const won = play.has('hard');
  play.playsFor(['hard']);
  const { best, mark, tells } = await hard.plays(play, (last?.goes ?? 1) - 1);
  if (best) {
    play.hit();
    play.scene.celebrate('main');
  } else play.miss();
  if (mark !== null) play.leaveMark(mark);
  play.mood('won');
  const before = won ? (last?.last ?? null) : null;
  const text = tells ?? (mark === null ? goodbye : hard.marks.compare(mark, before));
  // The last one of the level, and nobody had it until now.
  const all = best && !won && play.has('first') ? '¡Las tres! ' : '';
  await play.goodbye(all + text, { label: AGAIN.label, way: 'hard', star: !play.has('hard') });
}

/**
 * The box hangs over main until you let it go, and then it is his. `retry` doesn't wait: what brought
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
    retry = false,
    ready = retry ? '¡Ahí va! Seguí tocando.' : '¡Ahí va! Prepará el dedo.',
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
    retry?: boolean;
    /** Nothing at all moves meanwhile. */
    silent?: boolean;
  },
): Promise<MainWork & { answer: string }> {
  play.hang(job);
  let answer = DROP.id;
  if (!retry) {
    play.show('main', ask);
    answer = await play.ask(...choices);
  }
  play.show('main', ready);
  await (before?.() ?? play.wait(retry ? 1400 : 1000));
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
