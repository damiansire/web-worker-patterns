import type { PageChange } from '../../../../core/domain/workers/lamps.worker.logic';
import type { Picture } from '../../../../core/domain/workers/photo.pictures';
import { BOX_NUDGES } from '../story.nudge';
import { album, LevelScript, LONG_MS, Outcome, theBoxFalls, tryAnother } from './level.beats';
import { MARKS } from './level.marks';
import type { Choice, LevelPlay } from './level.play';

/** Both rows light together for a while, so that what stops had been seen going. */
const TOGETHER_MS = 1200;

/** Something of the page to be changed, and how it is asked for. */
interface Request {
  word: string;
  ask: string;
  change: PageChange;
}
const TITLE: Request = {
  word: 'título',
  ask: 'Hay que cambiar el título de tu página. ¿Quién?',
  change: { type: 'retitle', title: 'Tic, tac' },
};
const BACKGROUND: Request = {
  word: 'fondo',
  ask: 'Ahora hay que pintar el fondo de tu página. ¿Quién?',
  change: { type: 'tint', color: '#f7cfd8' },
};

/** Any of the three can do it. What changes is whose clock waits for the box: only his. */
const WHO: readonly (Choice & { id: 'main' | 'worker' | 'other' })[] = [
  { id: 'main', label: 'Main', who: 'main' },
  { id: 'worker', label: 'El worker', who: 'worker' },
  { id: 'other', label: 'Otro worker', who: 'other' },
];

/** "Tic, tac": two clocks at the same time, one on each thread, and a box for main. */
export function counter(): LevelScript {
  const photo = album(1);
  let silent: number | null = null;

  return {
    mark: () => silent,

    seal: ['Reloj parejo,', 'en un worker'],
    bravo: '¡Cada uno en lo suyo!',
    code: '¿Vemos los relojes por dentro? Tocá «Código».',
    goodbye: 'Listo. Un reloj parejo, en un worker.',

    opening: (play) => play.say('main', 'Cada uno prende una luz cada medio segundo.'),

    async happens(play) {
      // One clock alone has nothing to be compared with.
      while (!(await play.page.workerReady())) await tryAnother(play);
      const work = await theBoxFalls(play, {
        job: photo(0),
        ask: 'Soltame la caja y mirá mis luces.',
        nudges: BOX_NUDGES.counter,
        ready: 'Arrancamos los dos… ¡y ahí va!',
        note: 'Main está ocupado. ¿Qué luces siguen?',
        before: async () => {
          play.startClocks();
          await play.wait(TOGETHER_MS);
        },
      });
      // What the two clocks really did: where main stopped, and what the worker ticked meanwhile.
      const lit = play.ticksBetween('main', 0, work.from);
      const due = play.ticksBetween('worker', work.from, work.to);
      const told = play.say('main', `Volví. Mis luces se habían quedado en ${lit}.`);
      await play.scene.thaw();
      await told;
      if (work.music === 'cut') {
        await play.say('main', 'Mi música también se cortó: va con un reloj mío.');
      }
      play.scene.tray.show(true);
      const why = play.say('main', 'Del reloj guardo un solo tic. Los otros rebotan.');
      await play.scene.tray.ticks(due);
      await why;
      await play.say('main', 'Tus clics me esperan todos. De los tics, uno solo.');
      play.scene.tray.show(false);
    },

    async solved(play) {
      await play.clocksDone();
      silent = play.silence();
      await play.say(
        'worker',
        play.page.workerPaints
          ? 'Las mías las prendí yo, sin esperar a main.'
          : 'Mi reloj no paró. Main recién ahora pudo mostrarlo.',
      );
    },

    async chooses(play) {
      while (!(await isChanged(play, TITLE)));
    },

    async rematch(play, go) {
      await isChanged(play, go % 2 ? TITLE : BACKGROUND);
    },

    hard: {
      label: 'sin frenar relojes',
      teaser: 'que no pare ningún reloj.',
      marks: MARKS.counter,
      plays: (play, turn) => withoutStopping(play, photo(turn + 1)),
    },
  };
}

/** A box, and two clocks that can't stop. With another worker none of them has to. */
async function withoutStopping(play: LevelPlay, photo: Picture): Promise<Outcome> {
  for (;;) {
    while (!(await play.page.workerReady())) await tryAnother(play);
    play.hang(photo);
    play.show('main', 'Viene otra foto. Que no pare ningún reloj. ¿Quién la arregla?');
    const who = (await play.ask(...WHO)) as (typeof WHO)[number]['id'];
    play.show('main', `Arrancamos los dos… ¡y ${who === 'other' ? 'que venga otro' : 'ahí va'}!`);
    play.startClocks();
    if (who === 'main') {
      await play.wait(TOGETHER_MS);
      await play.mainWorks({ ms: LONG_MS, note: 'Main está ocupado. ¿Qué luces siguen?' });
      const told = play.say('main', 'Volví. Paró mi reloj: la caja la tenía yo.');
      await play.scene.thaw();
      await told;
    } else {
      // Getting to him takes the box about as long.
      await play.hand(who);
      play.show('main', who === 'worker' ? 'Yo estoy libre. Mirá sus luces.' : 'Mirá las luces.');
      const work = await play.workerWorks(LONG_MS, who);
      if ('error' in work) {
        await play.scene.fumble(who);
        await tryAnother(play, who);
        continue;
      }
      await play.scene.deliver(work.answer, who);
      if (who === 'worker') {
        await play.say('worker', 'Paró mi reloj: yo también hago una cosa por vez.');
      } else await play.say('main', 'Somos tres hilos: tres cosas a la vez.');
    }
    await play.clocksDone();
    const mark = play.silence();
    const best = who === 'other';
    if (mark === null) {
      return { best, mark, tells: 'Con la pausa, no pude medir los relojes.' };
    }
    // A computer with a lot to do is late for a tick, too. That isn't up to who had the box.
    if (best && mark) return { best, mark: null, tells: 'Esa era: con otro worker no se frenan.' };
    return { best, mark };
  }
}

/**
 * Not everything goes to a worker: the page can only be touched by main. Resolves with whether he was
 * the one who got to do it.
 */
async function isChanged(play: LevelPlay, { word, ask, change }: Request): Promise<boolean> {
  const box = { words: [word], small: true };
  play.show('main', ask);
  const who = await play.ask(
    { id: 'main', label: 'Main', who: 'main' },
    { id: 'worker', label: 'El worker', who: 'worker' },
  );
  if (who === 'worker') {
    await play.scene.handToWorker(box);
    await play.page.workerChanges(change);
    await play.scene.fumble();
    play.miss();
    await play.say('worker', 'No puedo: desde acá no veo tu página.');
    return false;
  }
  await play.mainDoes(box, () => play.page.change(change));
  play.hit();
  play.scene.celebrate('main');
  await play.say('main', play.bravo('La página la toco solo yo.'));
  return true;
}
