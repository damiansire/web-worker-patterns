import { secs, times } from '../story.taps';
import { Fate, Job, Score } from './six.deal';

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
export const NEXT_ROUND = 'Página nueva, cajas nuevas. Mirá bien cada dibujo.';
/** Nobody says it: with the box in his arms, main can't talk. */
export const BUSY_NOTE = 'Main está ocupado. La página no contesta.';
export const WAIT_FOR_IT = 'Esperá: todavía la están haciendo.';
export const READY = 'Tu página está lista. ¡Probala!';
export const THE_RULE = 'Lo pesado, al worker.\nLo de la página, yo, de a poco.';
export const WORKER_BROKE = 'El worker no arrancó. Dásela a otro.';

/** Main put the box down: the page answers again. */
export function afterStuck(job: Job, ms: number, touches: number): string {
  if (touches) return `Tocaste ${times(touches)}. Recién ahora me entero.`;
  if (job.again) return `Quedó igual: ya estaba hecha. Y esperaste ${secs(ms)}.`;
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

/** Why a box comes back, and who says it. */
export const COMES_BACK: Readonly<Partial<Record<Fate, { who: 'main' | 'worker'; text: string }>>> =
  {
    needed: { who: 'main', text: '¡No, esa hace falta!' },
    solid: { who: 'main', text: 'Es de una sola pieza: no se corta.' },
    tiny: { who: 'main', text: 'Esa ya es chiquita. No hay qué cortar.' },
    'no-page': { who: 'worker', text: 'No veo la página. Eso es de main.' },
  };

/** The two things that matter, big: how many went well, and whether the page ever stopped. */
export function results({ well, of, stuckMs }: Score): { well: string; stuck: string } {
  return {
    well: `${well} de ${of}`,
    stuck: stuckMs ? `La página se trabó ${secs(stuckMs)}` : 'La página no se trabó nunca',
  };
}

/** What main says about the round, before the rule. */
export function closing({ well, of, stuckMs }: Score): string {
  if (well === of) return '¡Todas en su lugar! No paré ni una vez.';
  if (stuckMs) return '¿Otra vuelta? A ver si no me trabás.';
  return 'No me trabaste. ¿Otra, sin viajes de más?';
}
