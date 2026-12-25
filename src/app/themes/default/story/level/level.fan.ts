import { Picture } from '../../../../core/domain/workers/photo.pictures';
import {
  album,
  callTheWorker,
  heLeaves,
  LevelScript,
  LOOK_MS,
  theBoxFalls,
  theWorkerDoesIt,
} from './level.beats';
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

/**
 * Main is back, and he asks about what you noticed. Being wrong takes nothing away: it is just what
 * you came to see.
 */
function back(bet: Bet, slid: boolean): string {
  if (bet === 'clock') {
    return slid
      ? '¡Le diste! Y la tira te siguió. ¿Quién la movía?'
      : '¡Le diste! Se frenó mi reloj. ¿Quién movía lo demás?';
  }
  return slid
    ? 'Se frenó mi reloj y la tira te siguió. ¿Quién la movía?'
    : 'Se frenó mi reloj y lo demás siguió. ¿Quién lo movía?';
}

/**
 * "Lo que no se congela": you bet on what is going to stop, and you see it. The rest goes on with
 * main busy, so there is somebody else behind it.
 */
export function fan(): LevelScript {
  const photo = album(3);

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
      const told = play.say('main', back(work.answer as Bet, play.page.slid()));
      play.page.credit('clock', 'main');
      await play.scene.thaw();
      play.win('saw');
      await told;
      const drum = work.music === 'cut';
      if (drum) await play.say('main', '¿Oíste? Mi música se cortó y el tambor no.');
      play.meetCompositor();
      await play.wait(1000);
      const his = play.say(
        'compositor',
        'Yo, el compositor: otro hilo. Muevo lo que ya está pintado.',
      );
      play.page.credit('fan', 'compositor');
      play.page.credit('strip', 'compositor');
      // The one that told how long main was away is his, too: it goes round again.
      play.ring.set(RING_MS);
      await his;
      play.ring.set(null);
      if (drum) await play.say('compositor', 'El tambor no: ese lo toca el hilo de audio.');
      play.page.forgetBet();
    },

    async solved(play) {
      await callTheWorker(play, 'Ahora la misma caja, con un worker.');
      await theWorkerDoesIt(play, 'Mirá tu página: no se frena nada.');
      play.win('fixed');
      await heLeaves(play, 'Listo, y mi reloj no se frenó: yo estuve libre.');
    },

    chooses: (play) => sign(play, photo),
  };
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
  play.show('main', 'Este «cargando» no puede frenarse. ¿Quién lo mueve?');
  for (let box = 1; ; box++) {
    moves(play, null);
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
    play.show('main', 'Se frenó conmigo. ¿Quién lo mueve, entonces?');
    await play.scene.thaw();
    await play.wait(LOOK_MS);
  }
}
