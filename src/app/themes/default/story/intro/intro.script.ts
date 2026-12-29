import { INTRO_STEP_IDS, IntroStepId } from '../story.levels';
import { burst } from './intro.desk';
import type { IntroPlay } from './intro.play';

/**
 * What main says and does in "Conocé a main". It goes on by itself until it is the player's turn:
 * there it waits for them, for as long as it takes. Nothing is done in their place.
 */
type Step = (play: IntroPlay) => Promise<void>;

const hello: Step = async (play) => {
  play.props.put('yarn');
  play.show('¡Hola! Soy main. En una página, casi todo lo hago yo.');
  await play.ask({ id: 'greet', label: '¡Hola, main!' });
  play.props.tug();
  await play.say('¡Jiji! Ese toque también lo atendí yo.');
  await play.say('Soy un hilo: hago una cosa por vez, en orden.');
};

const code: Step = async (play) => {
  play.props.put('sheet');
  play.show('Ese papel es código: me dice qué hacer. Pasámelo y mirá.');
  await play.ask({ id: 'code', label: 'Tomá, leé este código' });
  play.show('Leo una línea, la termino y sigo con la otra…');
  await play.props.read();
  await play.say('¡Listo! Nunca leo dos líneas a la vez.');
};

const tray: Step = async (play) => {
  play.props.put('desk');
  play.page.set(true);
  play.slow.set(true);
  play.show('Tus toques también los atiendo yo. Tocá el corazón.');
  await play.touch();
  const told = play.say('Miro la bandeja, tomo la tarjeta, la hago y la sello.');
  await play.empty();
  await told;
  await play.say('¡Hecho! Voy en cámara lenta: de verdad tardo milésimas.');

  play.show('¿Y si me llegan varias juntas?');
  await play.ask({ id: 'five', label: 'Ahí van cinco juntas' });
  // Or they are there already, one by one from the player's finger.
  if (!play.crowded) void play.pour(burst(play.typed()));
  await play.say('De a una. Las demás esperan en la bandeja.');
  await play.empty();
  await play.say('¡Listas todas! En orden y de a una.');
  await play.quiet(1500);
};

const busy: Step = async (play) => {
  play.props.put('desk');
  play.page.set(true);
  play.slow.set(true);
  play.hang();
  play.show('Lo malo: con algo pesado en las manos, no puedo parar.');
  await play.ask({ id: 'box', label: 'Tomá esta caja' });
  play.show('¡Uy! Esa es pesada…');
  // With main busy, the tray has to be seen filling up with the player's own touches.
  await play.load('Main está ocupado. Tocá el corazón y mirá la bandeja.');
  await play.touch();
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
