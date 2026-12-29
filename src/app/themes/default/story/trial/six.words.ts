import { beats, Round } from '../story.save';
import { secs, times } from '../story.taps';
import {
  endedWell,
  Fate,
  Given,
  Job,
  noticedMs,
  Place,
  Score,
  TRAITS,
  wellPlaced,
  worstOf,
} from './six.deal';

/** What is said in "Seis cajas". Every number in it was measured. */

/** On each box, in one or two words: the drawing says the rest. */
export const BOX_WORDS: Readonly<Record<Job['kind'], string>> = {
  photo: 'achicar foto',
  stars: 'poner estrellas',
  sort: 'ordenar lista',
  sum: 'sumar',
  button: 'pintar',
};

export const FIRST_LINE = '¿A quién le das esta caja?';
/** To whoever came through the small door of the home, that says "Ya sé qué es un worker". */
export const SHOW_ME = 'A ver si es cierto.\n¿A quién le das esta?';
export const NEXT_ROUND = 'Otra página. Mirá bien cada dibujo.';
/** Nobody says it: with the box in his arms, main can't talk. */
export const BUSY_NOTE = 'Main está ocupado. La página no contesta.';
export const WAIT_FOR_IT = 'Esperá: todavía la están haciendo.';
export const NOT_YET = 'Todavía le faltan cajas.';
export const READY = 'Tu página está lista. ¡Probala!';
export const THE_RULE = 'Lo pesado, al worker.\nLo de la página, yo, de\xa0a\xa0poco.';
export const WORKER_BROKE = 'El worker no arrancó. Dásela a otro.';

/** Main put the box down: the page answers again. */
export function afterStuck(job: Job, ms: number, touches: number): string {
  if (touches) return `Tocaste ${times(touches)}. Recién ahora me entero.`;
  if (job.again) return `Ya estaba hecha, y esperaste ${secs(ms)}.`;
  return `¡Uf! Tu página esperó ${secs(ms)}.`;
}

export const afterQuick = (job: Job, total: number): string =>
  job.kind === 'sum'
    ? `Da ${total}. Lo chiquito lo hago al toque.`
    : '¡Pintado! Lo de la página es lo mío.';

const AWAY = [
  'La hace él. Yo te sigo atendiendo.',
  'Otra para él. La página, como si nada.',
  'Él a lo suyo, yo a lo mío.',
];

/** Main, once the worker has the box. `before` is how many big ones he already had. */
export function whileAway(job: Job, before = 0): string {
  if (job.again) return 'Mmm… ¿esa no estaba hecha?';
  if (job.kind === 'sum') return 'Tanto viaje por una cuenta chiquita…';
  return AWAY[before % AWAY.length];
}

/** How a job went for the worker: what he worked, and how long the page waited for it in all. */
export interface Trip {
  ms: number;
  totalMs: number;
  /** He was busy with another one when it came. */
  queued: boolean;
}

/** The worker, when he brings the answer. With nothing to tell, he just brings it. */
export function afterTrip(job: Job, total: number, trip: Trip): string {
  if (job.again) return 'Listo. Pero quedó igual: ya estaba.';
  if (job.kind !== 'sum') return '';
  if (trip.queued) return `Da ${total}. Esperó ${secs(trip.totalMs)}: estaba con la otra.`;
  // It is said only if it was so.
  return trip.totalMs > trip.ms * 2
    ? `Da ${total}. Tardé más en venir que en sumar.`
    : `Da ${total}.`;
}

export const whileCut = (job: Job): string =>
  job.again ? 'De a poco, sí. Pero ya estaba hecha…' : 'Un pedazo, te atiendo, otro pedazo.';

export const BINNED = '¡Bien visto! Esa ya estaba hecha.';

/** Why a box comes back, and who says it. With `another` one out, it is said which one it was. */
export function comesBackFor(
  job: Job,
  fate: Fate,
  another = false,
): { who: 'main' | 'worker'; text: string } | null {
  switch (fate) {
    case 'needed':
      return { who: 'main', text: '¡No, esa hace falta!' };
    case 'solid':
      return { who: 'main', text: 'Es de una sola pieza: no se corta.' };
    case 'tiny':
      return { who: 'main', text: 'Esa ya es chiquita. No hay qué cortar.' };
    case 'no-page': {
      const which = NAMES[job.kind].toLowerCase();
      if (another) return { who: 'worker', text: `Con ${which} no puedo: no veo la página.` };
      // The big one, whole, would hold the page: he says that too.
      const how = TRAITS[job.kind].heavy ? ', y de a poco' : '';
      return { who: 'worker', text: `No veo la página. Eso es de main${how}.` };
    }
    default:
      return null;
  }
}

/** The two things that matter, big: how many went well, and whether the page ever stopped. */
export function results({ well, of, stuckMs }: Score): { well: string; stuck: string } {
  return {
    well: `${well} de ${of}`,
    stuck: stuckMs ? `La página se trabó ${secs(stuckMs)}` : 'La página no se trabó nunca',
  };
}

/** What main says about the round, first of all. `best` is the best one before it. */
export function closing({ well, of, stuckMs }: Score, best: Round | null = null): string {
  if (best && beats({ well, stuckMs }, best)) {
    const before =
      best.well < well ? `, ${best.well} de ${of}` : ` me trabaste ${secs(best.stuckMs)}`;
    return `¡Tu mejor vuelta! Antes${before}.`;
  }
  if (well === of) return '¡Todas en su lugar! No paré ni una vez.';
  if (!well) return '¡Ni una! Qué día me diste. ¿Otra?';
  if (stuckMs) return '¿Otra vuelta? A ver si no me trabás.';
  return 'No me trabaste. ¿Otra, sin viajes de más?';
}

const NAMES: Readonly<Record<Job['kind'], string>> = {
  photo: 'La foto',
  stars: 'Las estrellas',
  sort: 'La lista',
  sum: 'La cuenta',
  button: 'El botón',
};
/** Where it goes, and why. It is as true for whoever got it right. */
const GOES: Readonly<Record<Job['kind'], string>> = {
  photo: 'La foto es pesada, y hace falta: al worker.',
  stars: 'Las estrellas son de la página: yo, en pedazos.',
  sort: 'La lista es pesada y de una pieza: al worker.',
  sum: 'La cuenta es chiquita: la hago yo, sin viaje.',
  button: 'El botón es de la página, y chiquito: yo.',
};
/** The photo has two good answers, and this is the other one. */
const CUT_TOO = 'Cortada también anda: te atiendo entre pedazo y pedazo.';

/** Where a box went, for whoever can't see the drawings. */
export const TO: Readonly<Record<Place, string>> = {
  main: 'a main',
  worker: 'al worker',
  scissors: 'en pedazos',
  trash: 'a la basura',
};

/** What main says about one box, when the round is over. If it held the page, with its time. */
export function lesson(given: Given): string {
  const { kind, again } = given.job;
  // Where it ended was a good place: on a slow device a piece can hold the page too, and to say
  // that it goes in pieces would be to ask for what was already done.
  const ms = endedWell(given) ? 0 : noticedMs(given);
  if (kind === 'photo' && wellPlaced(given) && given.places[0] === 'scissors') return CUT_TOO;
  if (!ms) return again ? `${NAMES[kind]} ya estaba hecha: a la basura.` : GOES[kind];
  const held = `${NAMES[kind]} me ${kind === 'stars' ? 'trabaron' : 'trabó'} ${secs(ms)}`;
  if (again) return `${held}, y ya estaba hecha.`;
  return `${held}. ${kind === 'stars' ? 'Dámelas en pedazos.' : 'Esa es para el worker.'}`;
}

export interface Said {
  text: string;
  /** Something went wrong, and it shows in his face. */
  sorry?: boolean;
  /** The box he is talking about. */
  about?: Job['id'];
}

/** Under the numbers of a round, the ones to beat. The first one has nothing to be compared with. */
export function record(score: Score, best: Round | null): { text: string; isNew: boolean } | null {
  if (!best) return null;
  if (beats(score, best)) return { text: 'Tu mejor vuelta', isNew: true };
  return { text: `Tu mejor vuelta: ${best.well} de ${score.of}`, isNew: false };
}

/** How the round ends: how it went, the box there is more to learn from, and the rule. */
export function ending(
  score: Score,
  given: readonly Given[],
  best: Round | null = null,
): readonly Said[] {
  const worst = worstOf(given);
  return [
    { text: closing(score, best), sorry: !score.well },
    ...(worst ? [{ text: lesson(worst), about: worst.job.id }] : []),
    { text: THE_RULE },
  ];
}
