import { comparedToMain } from '../story.taps';
import { callTheWorker, LevelScript, theBoxFalls, theWorkerDoesIt } from './level.beats';
import { LevelPlay } from './level.play';

/** Long enough to see whether the sign goes on or stops. */
const SIGN_MS = 1600;

/** "Lo que no se congela": what CSS moves goes on turning with main busy. */
export function fan(): LevelScript {
  let limit = 0;
  let mainMs = 0;

  return {
    missing: 'Te falta una estrella: mirá qué sigue con la caja puesta.',
    goodbye: 'Listo. Lo que no puede frenarse, con CSS.',

    opening: (play) => play.say('main', 'Ese reloj lo muevo yo, con JavaScript.'),

    async happens(play, again) {
      const work = await theBoxFalls(play, {
        ask: 'Soltá la caja y mirá qué se frena.',
        ready: '¡Ahí va! Mirá tu página.',
        note: 'Main está ocupado. ¿Qué sigue girando?',
        again,
      });
      limit = work.limit;
      mainMs = work.ms;
      const told = play.say('main', 'Volví. El reloj se frenó: lo movía yo.');
      await play.scene.thaw();
      play.win('saw');
      await told;
      await play.say('main', 'El ventilador no: lo mueve el compositor, otro hilo.');
    },

    async solved(play) {
      await callTheWorker(play, 'Ahora la misma caja, con un worker.');
      const work = await theWorkerDoesIt(play, limit, 'Mirá tu página: no se frena nada.');
      play.win('fixed');
      await play.say('worker', `Listo. ${comparedToMain(work.ms, mainMs)}`);
      await play.say('main', 'Y yo libre: el reloj no se frenó nunca.');
      await play.scene.workerLeave();
    },

    chooses: sign,
  };
}

/** Who has to move something that can't stop: main with JavaScript, or the browser with CSS. */
async function sign(play: LevelPlay): Promise<void> {
  for (;;) {
    play.page.spin(null);
    play.show('main', 'Este «cargando» no puede frenarse. ¿Quién lo mueve?');
    const by = await play.ask(
      { id: 'main', label: 'Main, con JavaScript', who: 'main' },
      { id: 'css', label: 'El navegador, con CSS', icon: 'page' },
    );
    play.page.spin(by === 'css' ? 'css' : 'main');
    play.show('main', 'A ver: me cae otra caja…');
    await play.wait(1300);
    await play.mainWorks({ ms: SIGN_MS, note: 'Main está ocupado. ¿Sigue girando?' });
    if (by === 'css') {
      const told = play.say('main', 'Siguió girando sin mí: esa era.');
      await play.scene.thaw();
      play.win('knows');
      play.scene.celebrate('main');
      await told;
      return;
    }
    const told = play.say('main', 'Se frenó conmigo. Probá la otra.');
    await play.scene.thaw();
    await told;
  }
}
