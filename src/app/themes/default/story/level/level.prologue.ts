import { PRIMES_BOX } from '../scene/scene.box';
import { comparedToMain, secs, times } from '../story.taps';
import { callTheWorker, LevelScript, SHORT_MS, theBoxFalls, theWorkerDoesIt } from './level.beats';
import { LevelPlay } from './level.play';

/** "Main y su malabar": the same box, on main and on a worker. */
export function prologue(): LevelScript {
  /** How far main got: the worker is asked for exactly that. */
  let limit = 0;
  let mainMs = 0;

  return {
    missing: 'Te falta la primera estrella: tocame con la caja puesta.',
    goodbye: 'Listo. Lo pesado, a un worker, y yo te atiendo.',

    // Every touch on him is a ball he catches: that says more than any explanation.
    opening(play) {
      play.scene.listen(true);
      return play.say('main', 'Atiendo tus clics, corro el código y dibujo. ¡Tocame!');
    },

    async happens(play, again) {
      const work = await theBoxFalls(play, {
        ask: 'Esa caja es un trabajo pesado. Soltala y tocame.',
        note: 'Main está ocupado y la página no contesta. ¡Tocalo!',
        again,
      });
      limit = work.limit;
      mainMs = work.ms;
      const n = work.taps.length;
      play.scene.balls.fill(work.taps.flatMap((tap) => tap.spot ?? []));
      const told = play.say(
        'main',
        n
          ? `Volví. Me tocaste ${times(n)} y no te contesté.`
          : 'Volví. Con la caja puesta no me tocaste.',
      );
      await play.scene.thaw();
      if (n) play.win('saw');
      await told;
      // None got lost: he gets to them now, one by one.
      play.scene.balls.take();
      if (again) return;
      await play.say(
        'main',
        n ? 'Vos lo hiciste bien. Yo no estaba.' : `Estuve ${secs(mainMs)} sin atender a nadie.`,
      );
      await play.say('main', 'Soy un hilo: hago una cosa por vez.');
    },

    async solved(play) {
      await callTheWorker(play, 'Golpeá la puerta: ahí atrás hay un worker.');
      await play.say('worker', 'Soy otro hilo. Dame la misma caja.');
      const work = await theWorkerDoesIt(play, limit, 'Tocame ahora, mientras él cuenta.');
      await play.say('worker', `Listo. ${comparedToMain(work.ms, mainMs)}`);
      const n = work.taps.length;
      play.win('fixed');
      await play.say(
        'main',
        n ? `Y yo te contesté ${times(n)}, al toque.` : 'Y yo seguí libre: tu página no se trabó.',
      );
      await play.scene.workerLeave();
    },

    chooses: (play) => heavyAgain(play, limit),
  };
}

/** How far main gets in `SHORT_MS`, out of what he does in `LONG_MS`: each number costs more. */
const LIGHTER = 0.65;

/**
 * Another heavy box, a bit lighter than the first one. On main it hurts again, for real; on a
 * worker it doesn't. Whoever gets it second is asked for what the first one did.
 */
async function heavyAgain(play: LevelPlay, known: number): Promise<void> {
  // Without a first round in this visit, any number that is heavy enough will do.
  let limit = Math.round((known || 4_500_000) * LIGHTER);
  for (;;) {
    play.hang(PRIMES_BOX);
    play.show('main', 'Viene otra caja pesada. ¿Quién la hace?');
    const who = await play.ask(
      { id: 'main', label: 'Main', who: 'main' },
      { id: 'worker', label: 'Un worker', who: 'worker' },
    );
    if (who === 'worker') {
      await play.scene.workerEnter();
      await play.hand();
      play.win('knows');
      // Main says it: over the worker's head there is a box, and no room for words.
      const told = play.say('main', '¡Bien! Él cuenta y yo sigo libre.');
      const work = await play.workerWorks(limit);
      if ('ms' in work) {
        await play.scene.deliver(`${work.count.toLocaleString('es')} primos`);
        play.scene.celebrate('worker');
      } else await play.scene.fumble();
      await told;
      await play.scene.workerLeave();
      return;
    }
    ({ limit } = await play.mainWorks({ ms: SHORT_MS, note: 'Main está ocupado otra vez.' }));
    const told = play.say('main', 'Uf. Otra vez te dejé esperando.');
    await play.scene.thaw();
    await told;
  }
}
