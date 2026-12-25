import { album, LevelScript, theBoxFalls, tryAnother } from './level.beats';
import { LevelPlay } from './level.play';

/** Both rows light together for a while, so that what stops had been seen going. */
const TOGETHER_MS = 1200;

/** "Tic, tac": two clocks at the same time, one on each thread, and a box for main. */
export function counter(): LevelScript {
  const photo = album(1);

  return {
    missing: 'Te falta la primera estrella: mirá qué luces se frenan.',
    goodbye: 'Listo. Un reloj parejo, en un worker.',

    opening: (play) => play.say('main', 'Cada uno prende una luz cada medio segundo.'),

    async happens(play, again) {
      // One clock alone has nothing to be compared with.
      while (!(await play.page.workerReady())) await tryAnother(play);
      const work = await theBoxFalls(play, {
        job: photo(0),
        ask: 'Soltame la caja y mirá mis luces.',
        ready: 'Arrancamos los dos… ¡y ahí va!',
        note: 'Main está ocupado. ¿Qué luces siguen?',
        before: async () => {
          play.startClocks();
          await play.wait(TOGETHER_MS);
        },
        again,
      });
      // What the two clocks really did: where main stopped, and what the worker ticked meanwhile.
      const lit = play.ticksBetween('main', 0, work.from);
      const due = play.ticksBetween('worker', work.from, work.to);
      const told = play.say('main', `Volví. Mis luces se habían quedado en ${lit}.`);
      await play.scene.thaw();
      play.win('saw');
      await told;
      if (work.music === 'cut' && !again) {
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
      play.win('fixed');
      await play.say(
        'worker',
        play.page.workerPaints
          ? 'Las mías las prendí yo, sin esperar a main.'
          : 'Mi reloj no paró. Main recién ahora pudo mostrarlo.',
      );
    },

    chooses: retitle,
  };
}

/** Not everything goes to a worker: the page can only be touched by main. */
async function retitle(play: LevelPlay): Promise<void> {
  const title = 'Tic, tac';
  for (;;) {
    play.show('main', 'Hay que cambiar el título de tu página. ¿Quién?');
    const who = await play.ask(
      { id: 'main', label: 'Main', who: 'main' },
      { id: 'worker', label: 'El worker', who: 'worker' },
    );
    if (who === 'main') {
      await play.mainDoes({ words: ['título'], small: true }, () => play.page.retitle(title));
      play.win('knows');
      play.scene.celebrate('main');
      await play.say('main', 'Hecho. La página la toco solo yo.');
      return;
    }
    await play.scene.handToWorker({ words: ['título'], small: true });
    await play.page.workerRetitles(title);
    await play.scene.fumble();
    await play.say('worker', 'No puedo: desde acá no veo tu página.');
  }
}
