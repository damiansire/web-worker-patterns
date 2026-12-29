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
import { MARKS } from './level.marks';
import type { Animated, Movers, Restless, Thing } from './level.page';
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
 * What moves the clock and the fan in the encore, and what comes of it: another thing each time. It
 * is written under them, so there is no need to guess.
 */
const SWAPS: readonly { movers: Movers; ask: string; answer: Bet; right: string; wrong: string }[] =
  [
    {
      movers: { clock: 'CSS', fan: 'JavaScript' },
      ask: 'Los cambié: mirá abajo de cada uno. ¿Qué se frena?',
      answer: 'fan',
      right: '¡Le diste! El ventilador va con JavaScript: lo muevo yo.',
      wrong: 'Se frenó el ventilador: ahora va con JavaScript, lo muevo yo.',
    },
    {
      movers: { clock: 'CSS', fan: 'CSS' },
      ask: 'Hoy los dos van con CSS. ¿Qué se frena?',
      answer: 'drop',
      right: '¡Eso! Nada se frenó: con CSS no me necesitan.',
      wrong: 'No se frenó nada: con CSS no me necesitan.',
    },
    {
      movers: { clock: 'JavaScript', fan: 'JavaScript' },
      ask: 'Hoy los dos van con JavaScript. ¿Qué sigue andando?',
      answer: 'strip',
      right: '¡Le diste! La tira no me necesita. Los otros sí.',
      wrong: 'Siguió la tira: no me necesita. Los otros dos, sí.',
    },
  ];
/** What can't stop, and what main says of it. */
interface Going {
  what: Restless;
  ask: string;
  /** With main busy. */
  note: string;
  /** It was moved by him, and he was busy. */
  stopped: string;
  /** It wasn't. */
  went: string;
}
const SIGN: Going = {
  what: 'sign',
  ask: 'Este «cargando» no puede frenarse. ¿Quién lo mueve?',
  note: 'Main está ocupado. ¿Sigue girando?',
  stopped: 'Se frenó conmigo.',
  went: 'Siguió girando sin mí.',
};
const HEART: Going = {
  what: 'heart',
  ask: 'Este corazón no puede parar. ¿Quién lo hace latir?',
  note: 'Main está ocupado. ¿Sigue latiendo?',
  stopped: 'Se paró conmigo: lo hacía latir yo.',
  went: 'Siguió latiendo sin mí.',
};
/** Two animations of CSS that look alike: one of them has to be painted again, by main. */
const PAIRS: readonly { bars: readonly Animated[]; stops: Animated }[] = [
  { bars: ['width', 'transform'], stops: 'width' },
  { bars: ['opacity', 'left'], stops: 'left' },
];

/**
 * Main is back, and he asks about what you noticed. He tells you how your bet went, but there was no
 * star in it: it was a guess, and it is just what you came to see.
 */
function back(bet: Bet, slid: boolean): string {
  if (bet === 'clock') {
    return slid
      ? '¡Le diste! Y la tira te siguió. ¿Quién la movía?'
      : '¡Le diste! Se frenó mi reloj. ¿Quién movía lo demás?';
  }
  if (bet === 'fan')
    return '¡Casi! El ventilador siguió: se frenó mi reloj. ¿Quién movía lo demás?';
  if (bet === 'strip') {
    return slid
      ? '¡Casi! La tira te siguió: se frenó mi reloj. ¿Quién la movía?'
      : '¡Casi! La tira siguió: se frenó mi reloj. ¿Quién movía lo demás?';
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
  /** Of the two questions, how many were answered right the first time. */
  let hits: number | null = null;

  return {
    mark: () => hits,

    seal: ['Lo que no para,', 'al compositor'],
    bravo: '¡Miralo: sigue girando!',
    code: '¿Vemos cómo se mueve cada cosa? Tocá «Código».',
    goodbye: 'Listo. Lo que no puede frenarse, al compositor.',

    known: everythingIsKnown,

    opening: (play) => play.say('main', 'En tu página se mueven tres cosas. Deslizá la tira.'),

    async happens(play) {
      const work = await theBoxFalls(play, {
        job: photo(0),
        ask: '¿Qué se va a frenar cuando caiga la caja? Tocalo.',
        choices: BETS,
        ready: '¡Ahí va! Andá deslizando la tira.',
        note: 'Main está ocupado. ¡Deslizá la tira!',
        before: () => play.wait(1400),
      });
      hits = work.answer === 'clock' ? 1 : 0;
      const told = play.say('main', back(work.answer as Bet, play.page.slid()));
      play.page.credit('clock', 'main');
      await play.scene.thaw();
      if (work.answer === 'clock') play.scene.celebrate('main');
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
      await callTheWorker(play, 'Ahora la misma caja, con un worker. Golpeá su puerta.');
      await theWorkerDoesIt(play, 'Mirá tu página: no se frena nada.');
      await heLeaves(play, 'Listo, y mi reloj no se frenó: yo estuve libre.');
    },

    async chooses(play) {
      play.show('main', SIGN.ask);
      while (!(await goesOn(play, SIGN, photo(1 + play.misses)))) {
        play.show('main', `${SIGN.stopped} ¿Quién lo mueve, entonces?`);
        await play.scene.thaw();
        await play.wait(LOOK_MS);
      }
      if (hits !== null && !play.misses) hits += 1;
    },

    async rematch(play, go) {
      const going = go % 2 ? SIGN : HEART;
      play.show('main', going.ask);
      if (await goesOn(play, going, photo(go))) return;
      const told = play.say('main', going.stopped);
      await play.scene.thaw();
      await told;
    },

    hard: {
      label: 'al revés',
      teaser: 'cambio quién mueve cada cosa.',
      marks: MARKS.fan,
      async plays(play, turn) {
        play.compositor.set('out');
        const first = await swapped(play, SWAPS[turn % SWAPS.length], photo(2 * turn + 2));
        const second = await alike(play, PAIRS[turn % PAIRS.length], photo(2 * turn + 3));
        return { best: first && second, mark: Number(first) + Number(second) };
      },
    },
  };
}

/** The same three things, moved by others: you say what the box is going to do to them. */
async function swapped(play: LevelPlay, swap: (typeof SWAPS)[number], photo: Picture) {
  play.page.drive(swap.movers);
  play.hang(photo);
  play.show('main', swap.ask);
  const bet = await play.ask(...BETS.map((c) => (c.id === 'drop' ? { ...c, label: 'Nada' } : c)));
  play.show('main', '¡Ahí va!');
  await play.wait(1000);
  await play.mainWorks({ ms: SIGN_MS, note: 'Main está ocupado. ¿Qué se mueve?' });
  const right = bet === swap.answer;
  const told = play.say('main', right ? swap.right : swap.wrong);
  await play.scene.thaw();
  if (right) play.scene.celebrate('main');
  await told;
  play.page.forgetBet();
  return right;
}

/**
 * Not everything that goes with CSS is the compositor's: it depends on what it changes. He says so
 * first, and what each one changes is written under its name: it can be found out. The question has
 * all it takes, too: on a phone, what was said before it isn't there any more.
 */
async function alike(play: LevelPlay, { bars, stops }: (typeof PAIRS)[number], photo: Picture) {
  play.page.load(bars);
  play.hang(photo);
  await play.say('compositor', 'Las dos van con CSS, pero yo sólo muevo lo ya pintado.');
  play.show('main', 'Si hay que repintar, me toca a mí. ¿Cuál se frena?');
  const bet = await play.ask(...bars.map((id) => ({ id, label: id })), {
    id: 'none',
    label: 'Ninguna',
  });
  play.show('main', '¡Ahí va!');
  await play.wait(1000);
  await play.mainWorks({ ms: SIGN_MS, note: 'Main está ocupado. ¿Cuál sigue?' });
  const right = bet === stops;
  const why = 'hay que pintar de nuevo, y pinto yo.';
  const told = play.say(
    'main',
    right ? `¡Esa! Con ${stops} ${why}` : `Se frenó ${stops}: ahí ${why}`,
  );
  await play.scene.thaw();
  if (right) play.scene.celebrate('main');
  await told;
  if (!right) await play.say('compositor', 'Con transform y opacity, yo: muevo lo ya pintado.');
  return right;
}

function everythingIsKnown(play: LevelPlay): void {
  play.compositor.set('out');
  play.page.credit('clock', 'main');
  play.page.credit('fan', 'compositor');
  play.page.credit('strip', 'compositor');
}

/**
 * Who has to move something that can't stop: main with JavaScript, or the compositor with CSS. A box
 * falls on main, and it is seen. Resolves with whether it went on: if it didn't, what he says of it
 * is still to be said.
 */
async function goesOn(
  play: LevelPlay,
  { what, note, went }: Going,
  job: Picture,
): Promise<boolean> {
  /** The crank goes with it: it only turns for what is his. */
  const moves = (by: 'main' | 'css' | null) => {
    play.page.spin(by, what);
    play.cranks.set(by === 'css');
  };
  moves(null);
  const by = await play.ask(
    { id: 'main', label: 'Main, con JavaScript', who: 'main' },
    { id: 'css', label: 'El compositor, con CSS', who: 'compositor' },
  );
  moves(by === 'css' ? 'css' : 'main');
  play.show('main', 'A ver: me cae otra caja…');
  await play.wait(1300);
  await play.mainWorks({ job, ms: SIGN_MS, note });
  if (by === 'main') {
    play.miss();
    return false;
  }
  const told = play.say('main', play.bravo(went));
  await play.scene.thaw();
  play.hit();
  play.scene.celebrate('main');
  await told;
  return true;
}
