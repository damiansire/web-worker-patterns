import { comparedToMain, secs, times } from '../story.taps';
import {
  album,
  callTheWorker,
  heDoesIt,
  heLeaves,
  LevelScript,
  LOOK_MS,
  SHORT_MS,
  theBoxFalls,
  theWorkerDoesIt,
  WHO,
} from './level.beats';

/** "Main y su malabar": the same photo, fixed by main and by a worker. */
export function prologue(): LevelScript {
  const photo = album(0);
  let mainMs = 0;

  return {
    missing: 'Te falta la primera estrella: tocame con la caja puesta.',
    goodbye: 'Listo. Lo pesado, a un worker, y yo te atiendo.',

    // Every touch on him is a ball he catches: that says more than any explanation.
    opening(play) {
      play.lay(photo(0));
      play.scene.listen(true);
      return play.say('main', 'Atiendo tus clics, corro el código y dibujo. ¡Tocame!');
    },

    async happens(play, again) {
      const work = await theBoxFalls(play, {
        job: photo(0),
        ask: 'Arreglar esta foto es pesado. Soltame la caja y tocame.',
        note: 'Main está ocupado y la página no contesta. ¡Tocalo!',
        silent: !again,
        again,
      });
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
      let box = 1;
      play.hang(photo(box));
      play.show('main', 'Viene otra foto pesada. ¿Quién la arregla?');
      while ((await play.ask(...WHO)) === 'main') {
        await play.mainWorks({ ms: SHORT_MS, note: 'Main está ocupado otra vez.' });
        play.show('main', 'Uf, otra vez te dejé esperando. ¿Quién arregla la próxima?');
        await play.scene.thaw();
        await play.wait(LOOK_MS);
        play.hang(photo(++box));
      }
      await heDoesIt(play, '¡Bien! Él la arregla y yo sigo libre.');
      await play.scene.workerLeave();
    },
  };
}
