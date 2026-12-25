import { Box, PRIMES_BOX } from '../scene/scene.box';
import { tookText, waitOf } from '../story.taps';
import { heDoesIt, LevelScript, LONG_MS, SHORT_MS, theBoxFalls, whoDoesIt } from './level.beats';
import { AGAIN, Choice, LevelPlay } from './level.play';
import { CUTS, finerThan, holdsTheLine, LINE_MS, price, verdict } from './level.slices';

/** A job that is one single call: there is nowhere to stop in the middle of it. */
const CLOSED_BOX: Box = { words: ['contar', 'primos'], locked: true };
/** Without a first round in this visit, any number that is heavy enough will do. */
const HEAVY = 4_500_000;

const cutInto = (pieces: number): Choice => ({
  id: String(pieces),
  label: `En ${pieces}`,
  pieces,
});

/**
 * "La fila de main": what you touch while he is busy waits in his tray, in order. He can look at it
 * more often if you cut the box for him; and if it can't be cut, there is the worker.
 */
export function queue(): LevelScript {
  let limit = HEAVY;

  return {
    missing: 'Te falta la primera estrella: tocá mientras tengo la caja.',
    goodbye: 'Listo. Si se puede cortar, puedo yo. Si no, un worker.',

    async happens(play, again) {
      let retry = again;
      for (;;) {
        play.scene.tray.show(true);
        const work = await theBoxFalls(play, {
          ask: 'Soltá la caja y tocá «Tocame» varias veces.',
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
          await takeThem(play, taps.length);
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
        play.show('main', 'No llegaste a tocarlo con la caja puesta. ¿Probamos otra vez?');
        await play.scene.thaw();
        // Whoever doesn't want to touch isn't locked in here: the rest can be seen without it.
        if ((await play.ask(AGAIN, { id: 'skip', label: 'Seguir sin tocar' })) === 'skip') return;
        retry = true;
      }
    },

    async solved(play) {
      let ask = 'Cortala vos. Que ningún toque pase la raya.';
      let cuts = CUTS;
      play.scene.hang(PRIMES_BOX); // the touches that waited stay there, to be compared
      await play.say('main', '¿Y si me la das en pedazos?');
      for (;;) {
        play.goal.set(LINE_MS);
        play.scene.scissors(true);
        play.show('main', ask);
        const pieces = Number(await play.ask(...cuts.map(cutInto)));
        play.show('main', '¡Ahí va! Tocá «Tocame» todo el tiempo.');
        await play.scene.cut(Math.sqrt(pieces));
        await play.wait(900);
        const work = await play.mainWorksInPieces({
          ms: LONG_MS,
          pieces,
          meanwhile: 'Un pedazo, un vistazo a la bandeja. ¡Tocá!',
        });
        const finer = finerThan(pieces);
        const good = holdsTheLine(work) || !finer.length;
        const told = play.say('main', verdict(work));
        await play.scene.thaw();
        if (good) play.win('fixed');
        await told;
        if (good) {
          if (work.music === 'whole') {
            await play.say('main', '¿Oíste? En pedazos, mi música no se corta.');
          }
          await play.say('main', price(work));
          return;
        }
        ask = 'En más pedazos, miro más seguido. ¿En cuántos?';
        cuts = finer;
        play.scene.hang(PRIMES_BOX);
      }
    },

    async chooses(play) {
      play.goal.set(LINE_MS);
      play.scene.tray.show(true);
      play.hang(CLOSED_BOX);
      play.scene.scissors(true);
      const told = play.say('main', 'Esta viene cerrada: se hace de un tirón.');
      await play.wait(1100);
      await play.scene.cut(2);
      await told;
      while ((await whoDoesIt(play, 'No se puede cortar. ¿Quién la hace?')) !== 'worker') {
        const work = await play.mainWorks({ ms: SHORT_MS, note: 'Main está ocupado otra vez.' });
        limit = work.limit;
        play.scene.tray.fill(work.taps.length);
        const sorry = play.say('main', 'Uf. Otra vez te dejé esperando.');
        await play.scene.thaw();
        await takeThem(play, work.taps.length);
        await sorry;
        play.hang(CLOSED_BOX);
      }
      const work = await heDoesIt(play, {
        box: CLOSED_BOX,
        limit,
        bravo: '¡Eso! Seguí tocando: ahora nadie espera.',
      });
      if ('ms' in work) {
        const n = work.taps.length;
        await play.say(
          'main',
          n
            ? `${n === 1 ? 'Un toque' : `${n} toques`}, y ninguno esperó en la bandeja.`
            : 'La bandeja quedó vacía: nadie tuvo que esperarme.',
        );
      }
      await play.scene.workerLeave();
      play.scene.tray.show(false);
    },
  };
}

/** Main gets to the cards of his tray, one by one. */
async function takeThem(play: LevelPlay, n: number): Promise<void> {
  for (let i = 0; i < n; i++) await play.scene.tray.take();
}
