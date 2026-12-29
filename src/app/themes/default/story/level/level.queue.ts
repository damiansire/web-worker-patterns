import { Picture } from '../../../../core/domain/workers/photo.pictures';
import { BOX_NUDGES } from '../story.nudge';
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
import { FEWEST, MARKS } from './level.marks';
import { AGAIN, Choice, LevelPlay } from './level.play';
import { CLOSE_CUTS, CUTS, holdsTheLine, LINE_MS, passesTheLine, verdict } from './level.slices';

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

    seal: ['¿Se corta? Main', '¿No? Un worker'],
    bravo: '¡Dos cajas, dos soluciones!',
    code: '¿Querés ver cómo se corta? Tocá «Código».',
    goodbye: 'Listo. Si se puede cortar, puedo yo. Si no, un worker.',

    known: (play) => play.keeps(photo(0), 'main'),

    async happens(play) {
      for (let retry = false; ; retry = true) {
        play.scene.tray.show(true);
        const work = await theBoxFalls(play, {
          job: photo(box++),
          ask: 'Soltá la caja y tocá «Tocame» varias veces.',
          nudges: BOX_NUDGES.queue,
          ready: retry ? undefined : '¡Ahí viene! Prepará el dedo…',
          note: 'Main está ocupado. ¡Tocá el botón de tu página!',
          retry,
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
          await told;
          const taking = takeThem(play, n);
          await play.say('main', 'Tomo uno, termino y voy al siguiente: eso es el event loop.');
          await taking;
          return;
        }
        play.show('main', 'No llegaste con la caja puesta. Empezá a tocar, y la suelto.');
        await play.scene.thaw();
        // Whoever doesn't want to touch isn't locked in here: the rest can be seen without it.
        const skip: Choice = { id: 'skip', label: 'Seguir sin tocar' };
        if ((await play.ask({ ...AGAIN, byTouch: true }, skip)) === 'skip') return;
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
      await itIsLocked(play, 'Ordenar una lista es una sola llamada: no se corta. ¿Quién?');
      while ((await play.ask(...WHO)) === 'main') {
        await inOneGo(play, 'Uf, otra vez te dejé esperando. ¿Quién ordena la próxima?');
        play.hang('list');
      }
      await heSortsIt(play);
    },

    async rematch(play) {
      await itIsLocked(play, 'Viene otra lista, y tampoco se corta. ¿Quién la ordena?');
      if ((await play.ask(...WHO)) === 'worker') await heSortsIt(play);
      else await inOneGo(play, 'Uf, otra vez te dejé esperando.');
    },

    // Each cut costs: with how few can it be done? How long the photo takes is all there is to know.
    hard: {
      label: 'con menos cortes',
      teaser: 'cortar lo menos posible.',
      marks: MARKS.queue,
      async plays(play, turn) {
        play.scene.tray.show(true);
        play.show(
          'main',
          `La foto: ${secs(LONG_MS)}. ¿Cuántos pedazos, mínimo, para no pasar la raya?`,
        );
        const work = await cutOnce(play, CLOSE_CUTS, photo(3 * turn + 3));
        await play.scene.thaw();
        const { pieces, waits } = work;
        if (pieces < FEWEST) return { best: false, mark: null, tells: verdict(work) };
        // It is up to the cut. A computer with a lot to do can take its time with one of them.
        const tells = waits.some(passesTheLine)
          ? `Con ${pieces} alcanza, aunque alguno esperó de más.`
          : undefined;
        return { best: pieces === FEWEST, mark: pieces, tells };
      },
    },
  };
}

/** Cut into as many pieces as you say, and done like that. The question is on the screen already. */
async function cutOnce(play: LevelPlay, cuts: readonly number[], photo: Picture) {
  play.hang(photo, { keeps: true }); // the touches that waited stay there
  play.goal.set(LINE_MS);
  play.scene.scissors(true);
  const pieces = Number(await play.ask(...cuts.map(cutInto)));
  play.show('main', '¡Ahí va! Tocá «Tocame» todo el tiempo.');
  await play.scene.cut(pieces);
  await play.wait(900);
  return play.mainWorksInPieces({
    ms: LONG_MS,
    pieces,
    meanwhile: 'Un pedazo, un vistazo a la bandeja. ¡Tocá!',
  });
}

/** Until one cut holds the line, or there is no finer one. */
async function cutIt(play: LevelPlay, cuts: readonly number[], photo: () => Picture) {
  for (;;) {
    const work = await cutOnce(play, cuts, photo());
    // After one that falls short, only the finer ones are worth a try.
    cuts = cuts.filter((n) => n > work.pieces);
    if (holdsTheLine(work) || !cuts.length) {
      const told = play.say('main', verdict(work));
      await play.scene.thaw();
      await told;
      return work;
    }
    play.show('main', `${verdict(work)} ¿En cuántos pedazos?`);
    await play.scene.thaw();
    await play.wait(LOOK_MS);
  }
}

/** A list to sort: the scissors bounce off it, and you are asked who does it. */
async function itIsLocked(play: LevelPlay, ask: string): Promise<void> {
  play.goal.set(LINE_MS);
  play.scene.tray.show(true);
  play.hang('list');
  play.scene.scissors(true);
  play.show('main', ask);
  await play.wait(1100);
  await play.scene.cut(2);
}

/** Main does, and what you touched meanwhile waited for him. */
async function inOneGo(play: LevelPlay, text: string): Promise<void> {
  const { taps } = await play.mainWorks({ ms: SHORT_MS, note: 'Main está ocupado otra vez.' });
  play.miss();
  play.scene.tray.fill(taps.length);
  play.show('main', text);
  await play.scene.thaw();
  await takeThem(play, taps.length);
  await play.wait(LOOK_MS);
}

/** The worker does, and nobody waits. */
async function heSortsIt(play: LevelPlay): Promise<void> {
  const work = await heDoesIt(play, 'Seguí tocando: ahora nadie espera.');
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
}

/** Main gets to the cards of his tray, one by one. */
async function takeThem(play: LevelPlay, n: number): Promise<void> {
  for (let i = 0; i < n; i++) await play.scene.tray.take();
}
