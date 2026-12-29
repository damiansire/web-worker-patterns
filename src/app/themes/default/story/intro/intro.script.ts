import { INTRO_STEP_IDS, IntroStepId } from '../story.levels';
import type { IntroPlay } from './intro.play';

/**
 * What main says and does in "Conocé a main": only what the hands didn't tell in "Un minuto". What a
 * thread is, how he reads the code, and the name of the turn that the player has just been taking. It
 * goes on by itself: whatever the player can answer happens anyway if they don't.
 */
type Step = (play: IntroPlay) => Promise<void>;

/** How long an answer waits for the player, once main is done talking. */
const PATIENCE_MS = 5000;

const hello: Step = async (play) => {
  play.props.put('yarn');
  const asked = play.offer({ id: 'thread', label: '¿Qué es un hilo?' });
  await play.say('¡Hola! Soy main, el hilo principal de tu página.', asked);
  await play.wait(PATIENCE_MS / 2, asked);
  play.withdraw();
  play.props.tug();
  await play.say('Un hilo hace una cosa por vez, en orden.');
  if (play.didCards) await play.say('Como vos con las tarjetas: una, y después la otra.');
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

const recap: Step = async (play) => {
  play.props.put('turn');
  const given = play.offer({ id: 'heart', label: 'Tomá, un corazón' });
  await play.say('¿Y cómo sé qué me toca? Dame algo y mirá.', given);
  await play.wait(PATIENCE_MS, given);
  play.withdraw();
  play.slow.set(true);
  await play.handOver();
  await Promise.all([play.say('Miro la bandeja y tomo la primera.'), play.props.turn('take')]);
  await Promise.all([play.say('La hago, la sello y vuelvo a mirar.'), play.props.turn('back')]);
  void play.props.turn('name');
  await play.say('Esa vuelta se llama event loop.');
  play.slow.set(false);
  if (play.didCards) await play.say('La diste vos en «Un minuto», tarjeta por tarjeta.');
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

export const STEPS: Readonly<Record<IntroStepId, Step>> = { hello, code, recap };

/** Tells it from a step to the end. */
export async function tellIntro(play: IntroPlay, from = 0): Promise<void> {
  for (const id of INTRO_STEP_IDS.slice(from)) {
    play.enter(id);
    await STEPS[id](play);
    play.finish(id);
  }
  play.told.set(true);
}
