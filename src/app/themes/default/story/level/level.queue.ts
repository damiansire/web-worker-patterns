import { countPrimesUpTo } from '../../../../core/domain/workers/primes.worker.logic';
import { tookText, waitOf } from '../story.taps';
import { callTheWorker, LevelScript, theBoxFalls, theWorkerDoesIt } from './level.beats';
import { AGAIN, LevelPlay } from './level.play';

/** "La fila de main": what you touch while he is busy waits in his tray, in order. */
export function queue(): LevelScript {
  let limit = 0;

  return {
    missing: 'Te falta una estrella: tocá el botón con la caja puesta.',
    goodbye: 'Listo. Lo cortito lo hago yo; lo largo, un worker.',

    async happens(play, again) {
      let retry = again;
      for (;;) {
        play.scene.tray.show(true);
        const work = await theBoxFalls(play, {
          ask: 'Soltá la caja y tocá el botón varias veces.',
          ready: '¡Ahí viene! Prepará el dedo…',
          note: 'Main está ocupado. ¡Tocá el botón de tu página!',
          again: retry,
        });
        limit = work.limit;
        const { taps } = work;
        play.scene.tray.fill(taps.length);
        if (taps.length) {
          const told = play.say(
            'main',
            taps.length === 1
              ? 'Volví. Tu toque me esperó en la bandeja.'
              : `Volví. Tus ${taps.length} toques me esperaron en la bandeja.`,
          );
          await play.scene.thaw();
          play.win('saw');
          await told;
          const inOrder = play.say('main', 'Los atiendo en orden, de a uno.');
          for (let i = 0; i < taps.length; i++) await play.scene.tray.take();
          await inOrder;
          const longest = tookText(waitOf(taps[0]));
          await play.say(
            'main',
            taps.length === 1
              ? `Esperó ${longest} por culpa de la caja.`
              : `El primero fue el que más esperó: ${longest}.`,
          );
          if (!again) await play.say('main', 'Esa ronda mía se llama event loop.');
          return;
        }
        play.show('main', 'No llegaste a tocarlo con la caja puesta. Probemos otra vez.');
        await play.scene.thaw();
        await play.ask(AGAIN);
        retry = true;
      }
    },

    async solved(play) {
      await callTheWorker(play, 'Ahora la misma caja, con un worker.');
      const work = await theWorkerDoesIt(play, limit, 'Seguí tocando el botón de tu página.');
      const n = work.taps.length;
      play.win('fixed');
      await play.say(
        'main',
        n
          ? `${n === 1 ? 'Un toque' : `${n} toques`}, y ninguno esperó en la bandeja.`
          : 'La bandeja quedó vacía: nadie tuvo que esperarme.',
      );
      await play.scene.workerLeave();
      play.scene.tray.show(false);
    },

    chooses: tiny,
  };
}

const TINY = 10;

/** A job so short that calling a worker takes longer than doing it. Both are measured. */
async function tiny(play: LevelPlay): Promise<void> {
  const box = { words: ['hasta', String(TINY)], small: true };
  for (;;) {
    play.hang(box);
    play.show('main', 'Viene una chiquita: primos hasta 10. ¿Quién la hace?');
    const who = await play.ask(
      { id: 'main', label: 'Main', who: 'main' },
      { id: 'worker', label: 'Un worker', who: 'worker' },
    );
    if (who === 'main') {
      await play.mainWorks({ ms: 0, load: box });
      const told = play.say('main', `Son ${countPrimesUpTo(TINY)}. Ni te enteraste.`);
      await play.scene.thaw();
      play.win('knows');
      play.scene.celebrate('main');
      await told;
      return;
    }
    await play.scene.workerEnter();
    await play.scene.handToWorker(box);
    const work = await play.workerWorks(TINY);
    if ('ms' in work) {
      await play.scene.deliver(`${work.count} primos`);
      await play.say('worker', 'Son 4. Llamarme llevó más que contar.');
    } else {
      await play.scene.fumble();
    }
    await play.scene.workerLeave();
  }
}
