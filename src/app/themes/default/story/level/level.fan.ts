import { Picture } from '../../../../core/domain/workers/photo.pictures';
import { comparedToMain } from '../story.taps';
import { album, callTheWorker, LevelScript, theBoxFalls, theWorkerDoesIt } from './level.beats';
import type { Thing } from './level.page';
import { Choice, LevelPlay } from './level.play';

/** Long enough to see whether the sign goes on or stops. */
const SIGN_MS = 1600;
/** The ring, while it is being told whose it is. */
const RING_MS = 2400;

/** What you say is going to stop, by touching it. Not knowing also lets the box go. */
type Bet = Thing | 'drop';
const BETS: readonly (Choice & { id: Bet })[] = [
  { id: 'clock', label: 'El reloj', thing: 'clock' },
  { id: 'fan', label: 'El ventilador', thing: 'fan' },
  { id: 'strip', label: 'La tira', thing: 'strip' },
  { id: 'drop', label: 'No sé' },
];

/** Main is back. Being wrong takes nothing away: it is just what you came to see. */
const BACK: Readonly<Record<Bet, string>> = {
  clock: '¡Le diste! Se frenó mi reloj: lo muevo con JavaScript.',
  fan: 'El ventilador siguió. Se frenó mi reloj: lo muevo con JavaScript.',
  strip: 'La tira siguió. Se frenó mi reloj: lo muevo con JavaScript.',
  drop: 'Volví. Se frenó mi reloj: lo muevo con JavaScript.',
};

/**
 * "Lo que no se congela": you bet on what is going to stop, and you see it. The rest goes on with
 * main busy, so there is somebody else behind it.
 */
export function fan(): LevelScript {
  const photo = album(3);
  let mainMs = 0;

  return {
    missing: 'Te falta la primera estrella: mirá qué se frena.',
    goodbye: 'Listo. Lo que no puede frenarse, lo mueve el compositor.',

    known: everythingIsKnown,

    opening: (play) => play.say('main', 'En tu página se mueven tres cosas. Deslizá la tira.'),

    async happens(play, again) {
      const work = await theBoxFalls(play, {
        job: photo(0),
        ask: '¿Qué se va a frenar cuando caiga la caja? Tocalo.',
        choices: BETS,
        ready: '¡Ahí va! Andá deslizando la tira.',
        note: 'Main está ocupado. ¡Deslizá la tira!',
        before: () => play.wait(1400),
        again,
      });
      mainMs = work.ms;
      const told = play.say('main', BACK[work.answer as Bet]);
      play.page.credit('clock', 'main');
      await play.scene.thaw();
      play.win('saw');
      await told;
      const drum = work.music === 'cut';
      await play.say('main', whoElse(play.page.slid(), drum));
      play.meetCompositor();
      await play.wait(1000);
      const his = play.say('compositor', 'Yo, el compositor: otro hilo del navegador.');
      play.page.credit('fan', 'compositor');
      play.page.credit('strip', 'compositor');
      await his;
      await play.say('compositor', 'Muevo lo que ya está pintado. Pintar, no sé.');
      // That one, look: it goes round again while he says it.
      play.ring.set(RING_MS);
      await play.say('compositor', 'El aro de la esquina también lo muevo yo.');
      play.ring.set(null);
      if (drum) await play.say('compositor', 'El tambor no: ese lo toca el hilo de audio.');
      play.page.forgetBet();
    },

    async solved(play) {
      await callTheWorker(play, 'Ahora la misma caja, con un worker.');
      const work = await theWorkerDoesIt(play, 'Mirá tu página: no se frena nada.');
      play.win('fixed');
      await play.say('worker', `Listo. ${comparedToMain(work.ms, mainMs)}`);
      await play.say('main', 'Y yo libre: el reloj no se frenó nunca.');
      await play.scene.workerLeave();
    },

    chooses: (play) => sign(play, photo),
  };
}

/** Main asks about what you noticed: what you were sliding and, with the sound on, the drum. */
function whoElse(slid: boolean, drum: boolean): string {
  if (slid) {
    return drum
      ? 'La tira te siguió, y el tambor también. ¿Quién más hay?'
      : 'La tira te siguió. ¿Quién la movía, si yo estaba ocupado?';
  }
  return drum
    ? '¿Oíste? Mi música se cortó y el tambor no. ¿Quién más hay?'
    : '¿Y quién movía el ventilador, si yo estaba ocupado?';
}

function everythingIsKnown(play: LevelPlay): void {
  play.compositor.set('out');
  play.page.credit('clock', 'main');
  play.page.credit('fan', 'compositor');
  play.page.credit('strip', 'compositor');
}

/** The "cargando" sign, and the crank with it: it only turns for what is his. */
function moves(play: LevelPlay, by: 'main' | 'css' | null): void {
  play.page.spin(by);
  play.cranks.set(by === 'css');
}

/** Who has to move something that can't stop: main with JavaScript, or the compositor with CSS. */
async function sign(play: LevelPlay, photo: (box: number) => Picture): Promise<void> {
  for (let box = 1; ; box++) {
    moves(play, null);
    play.show('main', 'Este «cargando» no puede frenarse. ¿Quién lo mueve?');
    const by = await play.ask(
      { id: 'main', label: 'Main, con JavaScript', who: 'main' },
      { id: 'css', label: 'El compositor, con CSS', who: 'compositor' },
    );
    moves(play, by === 'css' ? 'css' : 'main');
    play.show('main', 'A ver: me cae otra caja…');
    await play.wait(1300);
    await play.mainWorks({
      job: photo(box),
      ms: SIGN_MS,
      note: 'Main está ocupado. ¿Sigue girando?',
    });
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
