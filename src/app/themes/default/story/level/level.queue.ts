import { Picture } from '../../../../core/domain/workers/photo.pictures';
import { secs } from '../story.taps';
import {
  album,
  heDoesIt,
  heLeaves,
  LevelScript,
  LONG_MS,
  LOOK_MS,
  SHORT_MS,
  theBoxFalls,
  WHO,
} from './level.beats';
import { MARKS } from './level.marks';
import { AGAIN, Choice, LevelPlay } from './level.play';
import { CUTS, cutsAfter, holdsTheLine, LINE_MS, verdict } from './level.slices';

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
  const photo = album(2);
  /** Each box brings another one. */
  let box = 0;
  let held: number | null = null;

  return {
    page: photo(box),
    mark: () => held,

    missing: 'Te falta la primera estrella: tocá mientras tengo la caja.',
    seal: ['¿Se corta? Main', '¿No? Un worker'],
    bravo: '¡Dos cajas, dos soluciones!',
    code: '¿Querés ver cómo se corta? Tocá «Código».',
    goodbye: 'Listo. Si se puede cortar, puedo yo. Si no, un worker.',

    known: (play) => play.keeps(photo(0), 'main'),

    async happens(play, again) {
      let retry = again;
      for (;;) {
        play.scene.tray.show(true);
        const work = await theBoxFalls(play, {
          job: photo(box++),
          ask: 'Soltá la caja y tocá «Tocame» varias veces.',
          ready: '¡Ahí viene! Prepará el dedo…',
          note: 'Main está ocupado. ¡Tocá el botón de tu página!',
          again: retry,
        });
        const n = work.taps.length;
        play.scene.tray.fill(n);
        if (n) {
          const told = play.say(
            'main',
            n === 1
              ? 'Volví. Tu toque me esperó en la bandeja.'
              : `Volví. Tus ${n} toques me esperaron en la bandeja, en orden.`,
          );
          await play.scene.thaw();
          play.win('saw');
          await told;
          const taking = takeThem(play, n);
          if (!again) {
            await play.say('main', 'Tomo uno, termino y voy al siguiente: eso es el event loop.');
          }
          await taking;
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
      play.show('main', '¿Y en pedazos? Cortala vos: que ningún toque pase la raya.');
      const work = await cutIt(play, CUTS, () => photo(box++));
      held = holdsTheLine(work) ? work.pieces : null;
      if (work.music === 'whole') {
        await play.say('main', '¿Oíste? En pedazos, mi música no se corta.');
      }
    },

    async chooses(play) {
      play.goal.set(LINE_MS);
      play.scene.tray.show(true);
      play.hang('list');
      play.scene.scissors(true);
      play.show('main', 'Ordenar una lista es una sola llamada: no se corta. ¿Quién?');
      await play.wait(1100);
      await play.scene.cut(2);
      while ((await play.ask(...WHO)) === 'main') {
        const work = await play.mainWorks({ ms: SHORT_MS, note: 'Main está ocupado otra vez.' });
        play.scene.tray.fill(work.taps.length);
        play.show('main', 'Uf, otra vez te dejé esperando. ¿Quién ordena la próxima?');
        await play.scene.thaw();
        await takeThem(play, work.taps.length);
        await play.wait(LOOK_MS);
        play.hang('list');
      }
      const work = await heDoesIt(play, '¡Eso! Seguí tocando: ahora nadie espera.');
      if ('ms' in work) {
        const n = work.taps.length;
        await heLeaves(
          play,
          n
            ? `${n === 1 ? 'Un toque, y no' : `${n} toques, y ninguno`} esperó en la bandeja.`
            : 'La bandeja quedó vacía: nadie tuvo que esperarme.',
        );
      } else await play.scene.workerLeave();
      play.scene.tray.show(false);
    },

    // Each cut costs: with how few can it be done? How long the photo takes is all there is to know.
    encore: {
      label: 'Otra vez, con menos cortes',
      marks: MARKS.queue,
      async plays(play, last) {
        box = 3 * (last?.goes ?? 1); // each time it starts with another photo
        play.scene.tray.show(true);
        play.show(
          'main',
          `La foto lleva ${secs(LONG_MS)}. ¿Con cuántos pedazos alcanza, como mínimo?`,
        );
        const work = await cutIt(play, cutsAfter(last?.last ?? null), () => photo(box++));
        return holdsTheLine(work) ? work.pieces : null;
      },
    },
  };
}

/**
 * Cut into as many pieces as you say, until one cut holds the line or there is no finer one. The
 * question is on the screen already.
 */
async function cutIt(play: LevelPlay, cuts: readonly number[], photo: () => Picture) {
  for (;;) {
    play.hang(photo(), { keeps: true }); // the touches that waited stay there
    play.goal.set(LINE_MS);
    play.scene.scissors(true);
    const pieces = Number(await play.ask(...cuts.map(cutInto)));
    play.show('main', '¡Ahí va! Tocá «Tocame» todo el tiempo.');
    await play.scene.cut(pieces);
    await play.wait(900);
    const work = await play.mainWorksInPieces({
      ms: LONG_MS,
      pieces,
      meanwhile: 'Un pedazo, un vistazo a la bandeja. ¡Tocá!',
    });
    // After one that falls short, only the finer ones are worth a try.
    cuts = cuts.filter((n) => n > pieces);
    if (holdsTheLine(work) || !cuts.length) {
      const told = play.say('main', verdict(work));
      await play.scene.thaw();
      play.win('fixed');
      await told;
      return work;
    }
    play.show('main', `${verdict(work)} ¿En cuántos pedazos?`);
    await play.scene.thaw();
    await play.wait(LOOK_MS);
  }
}

/** Main gets to the cards of his tray, one by one. */
async function takeThem(play: LevelPlay, n: number): Promise<void> {
  for (let i = 0; i < n; i++) await play.scene.tray.take();
}
