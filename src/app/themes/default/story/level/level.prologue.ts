import type { Picture } from '../../../../core/domain/workers/photo.pictures';
import { BOX_NUDGES } from '../story.nudge';
import { comparedToMain, secs, times } from '../story.taps';
import {
  album,
  callTheWorker,
  heDoesIt,
  heLeaves,
  leavesYouWaiting,
  LevelScript,
  LOOK_MS,
  SHORT_MS,
  theBoxFalls,
  theWorkerDoesIt,
  tryAnother,
  WHO,
} from './level.beats';
import { MARKS } from './level.marks';
import type { Choice, LevelPlay, MainWork } from './level.play';

/** Two photos: the time they take is shared, or main's is, or none of it is his. */
const WHOSE: readonly (Choice & { id: 'main' | 'both' | 'worker' })[] = [
  { id: 'main', label: 'Main', who: 'main' },
  { id: 'both', label: 'Una cada uno' },
  { id: 'worker', label: 'El worker', who: 'worker' },
];

/** "Main y su malabar": the same photo, fixed by main and by a worker. */
export function prologue(): LevelScript {
  const photo = album(0);
  let mainMs = 0;

  return {
    page: photo(0),
    mark: () => mainMs || null,

    missing: 'Te falta la primera estrella: empezá a tocarme, y suelto la caja.',
    goodbye: 'Listo. Lo pesado, a un worker, y yo te atiendo.',

    // Every touch on him is a ball he catches: in "Un minuto" they were cards, and it is the same.
    opening(play) {
      play.scene.listen('ear');
      return play.say('main', 'Tus toques son pelotitas: las atiendo de a una. ¡Tocame!');
    },

    async happens(play, again) {
      const work = await theBoxFalls(play, {
        job: photo(0),
        ask: 'Arreglar esta foto es pesado. Soltame la caja y tocame.',
        nudges: BOX_NUDGES.prologue,
        note: 'Main está ocupado y la página no contesta. ¡Tocalo!',
        silent: !again,
        again,
      });
      mainMs = work.ms;
      const n = work.taps.length;
      await isBack(
        play,
        work,
        n ? `Volví. Me tocaste ${times(n)} y no te contesté.` : `Volví. ${without(work, again)}`,
        // Twice in front of it is having seen it: nobody has to be quick for a star.
        () => (n || again) && play.win('saw'),
      );
      if (again) return;
      await play.say(
        'main',
        n ? 'Vos lo hiciste bien. Yo no estaba.' : `Estuve ${secs(mainMs)} sin atender a nadie.`,
      );
      if (work.music === 'cut') {
        await play.say('main', '¿Oíste? La música también se cortó: la toco yo.');
      }
      await play.say('main', 'Soy un hilo: hago una cosa por vez.');
    },

    async solved(play) {
      await callTheWorker(play, 'Golpeá la puerta: ahí atrás hay un worker.');
      await play.say('worker', 'Soy otro hilo. Dame la misma foto.');
      const work = await theWorkerDoesIt(play, 'Tocame ahora, mientras él la arregla.');
      await play.say('worker', `Listo. ${comparedToMain(work.ms, mainMs)}`);
      const n = work.taps.length;
      play.win('fixed');
      await heLeaves(
        play,
        n
          ? `Esta la viste aparecer, y yo te contesté ${times(n)}.`
          : 'Esta la viste aparecer: tu página no se trabó.',
      );
    },

    // On main it hurts again, for real; on a worker it doesn't.
    async chooses(play) {
      play.hang(photo(1));
      play.show('main', 'Viene otra foto pesada. ¿Quién la arregla?');
      while ((await play.ask(...WHO)) === 'main') {
        await play.mainWorks({ ms: SHORT_MS, note: 'Main está ocupado otra vez.' });
        play.miss();
        play.show('main', 'Uf, otra vez te dejé esperando. ¿Quién arregla la próxima?');
        await play.scene.thaw();
        await play.wait(LOOK_MS);
        play.hang(photo(1 + play.misses));
      }
      await heDoesIt(play, 'Él la arregla y yo sigo libre.');
      await play.scene.workerLeave();
    },

    // What is heavy isn't always a photo.
    async rematch(play, go) {
      const list = go % 2 === 0;
      play.hang(list ? 'list' : photo(go + 1));
      play.show(
        'main',
        list
          ? 'Ahora hay que ordenar una lista larguísima. ¿Quién?'
          : 'Ahora viene otra foto pesada. ¿Quién la arregla?',
      );
      if ((await play.ask(...WHO)) === 'main') return leavesYouWaiting(play);
      await heDoesIt(play, `Él la ${list ? 'ordena' : 'arregla'} y yo sigo libre.`);
      await play.scene.workerLeave();
    },

    encore: {
      label: 'Otra vez, con dos fotos',
      marks: MARKS.prologue,
      plays: (play, last) => {
        const goes = last?.goes ?? 1;
        return twoPhotos(play, [photo(goes * 2), photo(goes * 2 + 1)]);
      },
    },
  };
}

/** What he says of not being touched. The ones that came before the box got their answer. */
function without({ early }: MainWork, again: boolean): string {
  if (again) return 'Ya lo viste dos veces: la estrella es tuya.';
  return early
    ? 'Me tocaste antes de la caja, y te contesté.'
    : 'Con la caja puesta no me tocaste.';
}

/**
 * The touches of meanwhile are in the air. None got lost: he gets to them now, one by one. As soon
 * as his hands are free, while he is still telling it, comes the `next` thing.
 */
async function isBack(
  play: LevelPlay,
  work: MainWork,
  text: string,
  next: () => unknown = () => undefined,
): Promise<void> {
  play.scene.balls.fill(work.taps.flatMap((tap) => tap.spot ?? []));
  const told = play.say('main', text);
  await play.scene.thaw();
  await Promise.all([told, next()]);
  play.scene.balls.take();
}

/** Two at once, and main can't leave you waiting. Resolves with how long he did. */
async function twoPhotos(play: LevelPlay, [one, other]: [Picture, Picture]): Promise<number> {
  for (;;) {
    play.hang(one, { second: other });
    play.show('main', 'Vienen dos fotos. Que no te deje esperando. ¿Quién las arregla?');
    const whose = (await play.ask(...WHOSE)) as (typeof WHOSE)[number]['id'];
    if (whose === 'main') {
      play.show('main', '¡Ahí van las dos! Prepará el dedo.');
      await play.wait(LOOK_MS);
      const work = await play.mainWorks({
        ms: 2 * SHORT_MS,
        note: 'Main está ocupado con las dos. ¡Tocalo!',
      });
      await isBack(play, work, 'Volví. Hago una por vez: primero una y después la otra.');
      return work.ms;
    }
    if (whose === 'both') {
      play.show('main', 'Una para él y una para mí. ¡Ahí van!');
      const work = await play.bothWork({
        ms: SHORT_MS,
        note: 'Main está ocupado con la suya. Mirá la otra.',
      });
      if ('ms' in work) {
        const { answer, ms } = work;
        await isBack(play, work, 'Volví. Fuimos a la vez, pero igual te dejé esperando.', () =>
          play.scene.deliver(answer),
        );
        return ms;
      }
    } else {
      play.show('main', '¡Las dos para él! Tocame, que sigo libre.');
      await play.hand();
      const work = await play.workerWorks(2 * SHORT_MS);
      if ('ms' in work) {
        await play.scene.deliver(work.answer);
        const n = work.taps.length;
        await play.say(
          'main',
          `Él tardó ${secs(work.ms)}, y yo ${n ? `te contesté ${times(n)}` : 'estuve libre'}.`,
        );
        return 0;
      }
    }
    await play.scene.fumble();
    await tryAnother(play);
  }
}
