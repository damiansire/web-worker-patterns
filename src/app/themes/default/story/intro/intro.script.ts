import { PRIMES_BOX } from '../scene/scene.box';
import { INTRO_STEP_IDS, IntroStepId } from '../story.levels';
import { burst } from './intro.desk';
import type { IntroPlay } from './intro.play';

/**
 * What main says and does in "Conocé a main". It goes on by itself: whatever the player can
 * answer happens anyway if they don't. There is one single wait, in `busy`: with main busy, the
 * tray has to be seen filling up with the player's own touches.
 */
type Step = (play: IntroPlay) => Promise<void>;

/** How long an answer waits for the player, once main is done talking. */
const PATIENCE_MS = 5000;

const hello: Step = async (play) => {
  play.props.put('yarn');
  const greeted = play.offer({ id: 'greet', label: '¡Hola, main!' });
  let answered = false;
  const giggle = async () => {
    if (!greeted.taken || answered) return;
    answered = true;
    play.props.tug();
    await play.say('¡Jiji! Ese toque también lo atendí yo.');
  };
  await play.say('¡Hola! Soy main, el hilo principal de tu página.', greeted);
  await giggle();
  await play.say('Un hilo hace una cosa por vez, en orden.', answered ? undefined : greeted);
  await giggle();
  if (!answered) await play.wait(PATIENCE_MS / 2, greeted);
  await giggle();
};

const code: Step = async (play) => {
  play.props.put('sheet');
  const given = play.offer({ id: 'code', label: 'Tomá, leé este código' });
  await play.say('Yo leo tu JavaScript. Pasame ese código y mirá.', given);
  await play.wait(PATIENCE_MS, given);
  play.withdraw();
  play.show('Leo una línea, la termino y sigo con la otra…');
  await play.props.read();
  await play.say('¡Listo! Nunca leo dos líneas a la vez.');
};

const tray: Step = async (play) => {
  play.props.put('desk');
  play.page.set(true);
  play.slow.set(true);
  const touched = play.touch();
  play.pointing.set(true);
  await play.say('Tus toques también los atiendo yo. Tocá el corazón.', touched);
  await play.wait(PATIENCE_MS * 1.6, touched);
  play.pointing.set(false);
  if (!touched.taken) void play.drop({ kind: 'heart' });
  const told = play.say('Miro la bandeja, tomo la tarjeta, la hago y la sello.');
  await play.empty();
  await told;
  await play.say('¡Hecho! Voy en cámara lenta: de verdad tardo milésimas.');

  const five = play.offer({ id: 'five', label: 'Ahí van cinco juntas' });
  await play.say('¿Y si me llegan varias juntas?', five);
  await play.wait(PATIENCE_MS, five);
  play.withdraw();
  void play.pour(burst(play.typed()));
  await play.say('De a una. Las demás esperan en la bandeja.');
  await play.empty();
  await play.say('¡Listas todas! En orden y de a una.');
  await play.quiet(1500);
};

const busy: Step = async (play) => {
  play.props.put('desk');
  play.page.set(true);
  play.slow.set(true);
  play.scene.hang(PRIMES_BOX);
  const given = play.offer({ id: 'box', label: 'Tomá esta caja' });
  await play.say('Lo malo: con algo pesado en las manos, no puedo parar.', given);
  await play.wait(PATIENCE_MS, given);
  play.withdraw();
  play.show('¡Uy! Esa es pesada…');
  await play.load('Main está ocupado. Tocá el corazón y mirá la bandeja.');

  const touched = play.touch();
  play.pointing.set(true);
  await touched.when;
  play.pointing.set(false);
  await play.wait(4500);

  const back = play.unload();
  await play.say('¡Uf, terminé! Ahora sí: tus toques, en orden.');
  await back;
  await play.empty();
  await play.say('Con la caja en brazos, tu página no contestaba.');
  await play.say('¿Viste cuando una página se traba? Suele ser esto.');
  await play.quiet(1200);
};

const recap: Step = async (play) => {
  play.page.set(false);
  play.slow.set(true);
  play.props.put('turn');
  await Promise.all([play.say('Miro la bandeja y tomo la primera.'), play.props.turn('take')]);
  await Promise.all([play.say('La hago, la sello y vuelvo a mirar.'), play.props.turn('back')]);
  void play.props.turn('name');
  await play.say('Esa vuelta se llama event loop.');
  play.slow.set(false);
  const missing = play.missing();
  if (missing) {
    play.show(`Te falta ver «${missing}». ¿Vamos?`);
    return;
  }
  play.props.seal();
  await play.say('¡Listo, ya me conocés!');
  play.scene.invite(true);
  play.props.peek();
  play.show('Para las cajas pesadas tengo ayuda: los workers.');
};

export const STEPS: Readonly<Record<IntroStepId, Step>> = { hello, code, tray, busy, recap };

/** Tells it from a step to the end. */
export async function tellIntro(play: IntroPlay, from = 0): Promise<void> {
  for (const id of INTRO_STEP_IDS.slice(from)) {
    play.enter(id);
    await STEPS[id](play);
    play.finish(id);
  }
  play.told.set(true);
}
