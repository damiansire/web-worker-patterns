import type { Ending } from '../../../core/domain/bridge-crossing';
import { Keep, Round, waitOf } from '../../../core/domain/search-round';
import type { LifecycleStatus } from '../../../core/services/lifecycle-demo.service';
import type { Handing } from '../../../core/services/transfer-demo.service';
import { formatTime } from '../../../core/utils/format-time';
import type { What } from './demos/transfer-things.logic';

/**
 * What main and the worker say in each lesson: pure logic, from what happened to what is said.
 * One idea per line, twelve words at most (`lesson-lines.spec.ts` counts them), and nothing
 * that was not measured: the numbers come from the demo.
 */
export interface Line {
  who: 'main' | 'worker';
  text: string;
  /** Something went wrong, and it shows in main's face. */
  sorry?: true;
}

/** What fits in half a bubble, in letters. */
const HALF = 30;

/** Two short sentences go one under the other; anything else wraps on its own. */
export function inLines(text: string): string {
  const parts = text.split(/(?<=[.:?!]) /);
  return parts.length === 2 && parts.every((p) => p.length <= HALF) ? parts.join('\n') : text;
}

/** How wide a bubble has to be, in letters: one line if it fits, and if not two even ones. */
export function bubbleLetters(text: string): number {
  const parts = inLines(text).split('\n');
  return parts.length > 1 || text.length <= HALF + 4
    ? Math.max(...parts.map((p) => p.length))
    : Math.ceil(text.length / 2) + 5;
}

/** Less of a difference than this may be chance. */
const CLEARLY_MORE = 1.35;

/** From here on a page that stops is felt. */
const FELT_MS = 50;

const main = (text: string): Line => ({ who: 'main', text });
const sorry = (text: string): Line => ({ who: 'main', text, sorry: true });
const worker = (text: string): Line => ({ who: 'worker', text });

/** An address with no lesson behind it. */
export const LOST = main('Esta dirección no lleva a ningún lado. ¿Jugamos?');

/** Lesson 08: one number, kept by one worker, for every tab. */
export function sharedTabsLine(s: {
  drawn: boolean;
  others: number;
  count: number;
  together: boolean;
}): Line {
  if (s.together) return worker('El número lo guardo yo: es uno solo para todas.');
  if (s.drawn) return main('Acá no anda SharedWorker. Te lo dibujo.');
  if (s.others) return main('Ya hay otra pestaña. Sumá en cualquiera.');
  return s.count
    ? worker('Anotado. Ahora abrí otra pestaña.')
    : main('Abrí otra pestaña y sumá en cualquiera de las dos.');
}

/** Lesson 03: a letter goes and its answer comes back. */
export function messageLine(s: { empty: boolean; failed: boolean; answered: boolean }): Line {
  if (s.failed) return sorry('El worker no pudo contestar.');
  if (s.empty) return main('Escribí algo primero.');
  return s.answered ? worker('Te lo devuelvo en mayúsculas.') : main('Mandale algo al worker.');
}

/** Lesson 05: main only knows what reaches him. An error does; silence is a clock that ends. */
export function errorLine(s: {
  waiting: boolean;
  /** The worker said that it was halfway. */
  half: boolean;
  /** Main has not heard from it for as long as he can wait. */
  late: boolean;
  /** How the last box ended. */
  how: 'done' | 'failed' | 'fired' | null;
  /** It was the heavy one: whoever was ended had been working. */
  heavy: boolean;
  /** The three of them were tried. */
  all: boolean;
}): Line {
  if (s.waiting && s.late) {
    return sorry(`Esperé y no me dijo ${s.half ? 'más ' : ''}nada. ¿Lo despido?`);
  }
  if (s.waiting) {
    return s.half ? worker('Voy por la mitad.') : main('Solo sé lo que él me cuenta. Espero.');
  }
  if (s.how === 'fired' && s.heavy) return sorry('Estaba trabajando. Lo que hizo se perdió.');
  if (s.all) return main('Un error avisa. El silencio, no: para eso es el reloj.');
  switch (s.how) {
    case 'done':
      return main('Tardó más que mi reloj, pero me iba avisando.');
    case 'failed':
      return sorry('Falló, y lo supe en el acto. Él sigue ahí.');
    case 'fired':
      return main('Se fue, y este es otro. Mandale una caja.');
    case null:
      return main('Mandale una caja. Espero lo que da el reloj.');
  }
}

/** Lesson 06: a worker is born with its task and can be cut in the middle. */
export function lifecycleLine(s: { status: LifecycleStatus; births: number }): Line {
  switch (s.status) {
    case 'idle':
      return main('Todavía no hay worker. Nace cuando empezás.');
    case 'running':
      return s.births > 1
        ? worker('Soy otro worker. Empiezo de cero.')
        : worker('Estoy arreglando una foto. Si me cortás, se pierde.');
    case 'terminated':
      return sorry('Lo corté a la mitad. Lo que hacía se perdió.');
    case 'done':
      return main('Llegó al final y se cerró solo.');
  }
}

/** Lesson 07: main hands over three things, and each one goes copied or given. */
export function transferLine(s: {
  /** Main is copying the loose things: the page does not answer. */
  copying: boolean;
  /** What went last, or did not. Or main put the things in a box, or got back what it needed. */
  last: { what: What; how: Handing } | 'packed' | 'back' | null;
  /** How long the last copy took, and how much memory a photo needs. */
  copyMs: number;
  photoMb: number;
  /** The three of them got there. */
  all: boolean;
  /** Main still has things he does not need: he copied them. */
  spare: boolean;
}): Line {
  if (s.copying) return main('Copio de a una. No puedo contestar.');
  if (s.all && s.spare) return main('Listo. Pero guardo copias que no voy a usar.');
  if (s.all) return main('La que uso, la copio. Las demás, te las doy.');
  if (s.last === 'packed') return main('Ahora es una sola caja. ¿Te la doy?');
  if (s.last === 'back') return main('Me la devolvió. Si la voy a pintar, la copio.');
  if (!s.last) return main('Miles de cositas para vos. ¿Las copio o te las doy?');
  const copied = s.last.how === 'copy';
  switch (s.last.what) {
    case 'heap':
      return copied
        ? sorry(`Copiarlas me toca a mí. Me trabé ${formatTime(s.copyMs)}.`)
        : main('Así, sueltas, no puedo darlas. Solo copiarlas.');
    case 'box':
      return copied
        ? main('Una sola caja se copia rápido. Y quedan dos.')
        : main('Salió en el acto. Y ya no las tengo.');
    case 'photo':
      return copied
        ? main(`Ahora hay dos. Son ${s.photoMb} MB de más, y no la uso.`)
        : main('Ni me enteré. Y ya no la necesitaba.');
    case 'portrait':
      return copied
        ? main('Le pinté bigotes a la mía. La tuya sigue igual.')
        : sorry('¿Y mi foto? Te la di y la quería pintar.');
  }
}

interface Copied {
  pieces: number;
  ms: number;
}
/** Lesson 15: heavier and heavier boxes, whole or in pieces. `before`: the ones of the other curve. */
export function cloneCostLine(s: {
  running: boolean;
  last: Copied | null;
  before: Copied | null;
}): Line {
  if (s.running) return main('Copio cajas cada vez más pesadas.');
  if (!s.last) return main('¿Cuánto me ocupa copiar una caja? Medí una.');
  if (!s.before) return main(`La más pesada me ocupó ${formatTime(s.last.ms)}. Ahora medí otra.`);
  const [few, many] = s.last.pieces > s.before.pieces ? [s.before, s.last] : [s.last, s.before];
  return many.ms > few.ms * CLEARLY_MORE
    ? main('Pesan lo mismo, pero en pedacitos me cuesta más.')
    : main('Pesan lo mismo, y me costaron parecido.');
}

/** Lesson 09: the same truck for one worker, for a team of `fit` and for `twice` that. */
export function limitsLine(s: {
  /** How many are unloading right now; 0 if nobody is. */
  team: number;
  /** How many go at once in this device, which may be fewer than the team, or many more. */
  spots: number;
  fit: number;
  one: number | null;
  all: number | null;
  twice: number | null;
}): Line {
  if (s.team === 1) return main('Va de a una. Las demás esperan.');
  if (s.team > s.spots) {
    return main(`Son ${s.team}, pero ${s.spots === 1 ? 'entra' : 'entran'} ${s.spots} a la vez.`);
  }
  if (s.team) return main(`Van ${s.team} a la vez.`);
  if (s.one !== null && s.all !== null && s.twice !== null) {
    return s.all > s.twice * CLEARLY_MORE
      ? main('El doble terminó antes. Acá había más lugar.')
      : main('El doble no ayudó. Ya no había lugar.');
  }
  if (s.all !== null && s.twice === null) {
    return s.one !== null && s.one > s.all * CLEARLY_MORE
      ? main('¡Mucho antes! ¿Y si pongo el doble?')
      : main(`Tardaron ${formatTime(s.all)}. ¿Y si pongo el doble?`);
  }
  if (s.twice !== null) return main('¿Y con menos? Probá los otros.');
  if (s.one !== null) return main(`Uno tardó ${formatTime(s.one)}. ¿Y entre ${s.fit}?`);
  return main('Tres camiones iguales. ¿Cuántos workers hacen falta?');
}

/**
 * Lesson 10: the same boxes, given out by hand or taken from the line. `seen`: they were opened
 * once, so now it is known which ones are heavy.
 */
export function poolLine(s: {
  running: 'hand' | 'line' | null;
  seen: boolean;
  /** By hand, the first who has nothing left to do while the others go on, and if it had any. */
  free: { worker: number; none: boolean } | null;
  /** By hand: who ended last, and if everybody got the same amount of work. */
  hand: { last: number; even: boolean } | null;
  /** From the line: how long it took. */
  line: number | null;
}): Line {
  if (s.running === 'line') return main('El que termina, agarra la que sigue.');
  if (s.running === 'hand') {
    return s.free === null
      ? main('Cada uno hace las suyas.')
      : main(`El ${s.free.worker} no tiene ${s.free.none ? 'ninguna' : 'más'}, y no puede ayudar.`);
  }
  if (s.hand && s.line !== null) {
    return s.hand.even
      ? main('¡Empataste! Una pesada y una liviana cada uno.')
      : main('La fila no sabe cuál pesa más, y no le hace falta.');
  }
  if (s.hand) {
    return s.hand.even
      ? main('Quedó parejo. ¿Y si agarran de la fila?')
      : sorry(`El ${s.hand.last} quedó tapado. ¿Y si agarran de la fila?`);
  }
  if (s.line !== null) return main('Ahora se ve cuál pesa. ¿Le empatás a la fila?');
  return s.seen
    ? main('Ahora se ve cuál pesa. Repartilas otra vez.')
    : main('Son ocho cajas cerradas. ¿A quién le doy cada una?');
}

/** Lesson 11: a search for every letter, or only for the last one. Each round, when it is over. */
export function searchLine(s: {
  running: Keep | null;
  all: Round | null;
  last: Round | null;
}): Line {
  if (s.running === 'all') return worker('Las hago en orden. La tuya es la última.');
  if (s.running === 'last') return main('Mientras busca, guardo una sola: la más nueva.');
  const [all, last] = [s.all, s.last].map((round) => round && waitOf(round));
  if (all && last) {
    return all > last * CLEARLY_MORE
      ? main('Las del medio ni salieron. Esperar un poco también sirve.')
      : main('Esta vez esperaste parecido. Probá de nuevo.');
  }
  if (last) return main(`La tuya tardó ${formatTime(last)}. ¿Y si pido una por letra?`);
  if (s.all) {
    return cameOld(s.all)
      ? sorry('Primero llegaron las viejas. ¿Y si guardo solo la última?')
      : main('Escribiste despacio y no se juntó nada. ¿La escribo yo?');
  }
  return main('Buscá «naranja». ¿Una búsqueda por letra, o solo la última?');
}
/** After the last letter, some answers came that nobody wanted any more. */
function cameOld({ typed, done }: Round): boolean {
  return done.filter(({ to }) => to > typed.at(-1)!.at).length > 1;
}

/**
 * Lesson 12: two painters and one wall. `missing`: the bricks that were left out of the last one.
 * `clash`: in this one, both already chose the same brick.
 */
export function wallLine(s: {
  painting: boolean;
  turns: boolean;
  slow: boolean;
  clash: boolean;
  missing: number | null;
}): Line {
  if (s.painting) {
    if (s.turns) return main('Ahora cada uno saca número, como en la panadería.');
    return s.slow && s.clash
      ? main('Mirá: los dos eligieron el mismo ladrillo.')
      : main('Cada uno mira cuál sigue y lo pinta.');
  }
  if (s.missing === null) return main('Son dos pintores y una sola pared. ¿Qué puede salir mal?');
  if (s.turns) return main('Cada uno tuvo su número. No faltó ninguno.');
  if (!s.missing) return main('Esta vez no se pisaron. Probá de nuevo.');
  return s.slow
    ? sorry('Los dos pintan el mismo, y el siguiente queda sin nadie.')
    : sorry(`Pintaron doce cada uno, y quedaron ${s.missing} sin pintar.`);
}

/**
 * Lesson 14: main paints one clock and the worker the other, and the worker crosses a bridge that
 * turns. `sent`: he is on his way. `finger`: to where the finger is, or already there. `late`:
 * that finger touched with main busy. `touched`: the bridge was, at some moment. `again`: he fell
 * once, and the map he got was taken away.
 */
export function offscreenLine(s: {
  supported: boolean;
  failed: boolean;
  blocked: boolean;
  sent: boolean;
  finger: boolean;
  late: boolean;
  touched: boolean;
  hasMap: boolean;
  ending: Ending | null;
  kept: boolean | null;
  again: boolean;
}): Line {
  if (s.blocked) {
    if (!s.supported) return main('Estoy ocupado. No puedo pintar ninguno.');
    if (!s.sent) return main('Estoy ocupado. No puedo pintar el mío.');
    return s.hasMap
      ? main('Estoy ocupado. Ahora va solo.')
      : main('Le dije que cruce y me ocupaste.');
  }
  if (!s.supported) return main('Acá un worker no puede pintar. Los pinto yo a los dos.');
  if (s.failed) return sorry('El worker no llegó. Sin él no hay quien cruce.');
  if (s.late && s.ending !== 'fell') return sorry('Tocaste hace rato, y recién ahora te oigo.');
  if (s.finger) {
    return s.ending === 'alone'
      ? main('Te oigo y se lo cuento. Ocupame y tocá otra vez.')
      : main('Oigo tu dedo y se lo cuento. Ocupame.');
  }
  if (s.sent) {
    return s.hasMap
      ? main('Yo ni le hablo: va con el mapa.')
      : main('Yo lo guío: le aviso dónde doblar.');
  }
  if (s.ending === 'alone') {
    return s.touched
      ? main('Cruzó sin mí. Eso sí: tu dedo lo sigo oyendo yo.')
      : main('Cruzó sin mí. Pero tu dedo lo oigo yo: tocá el puente.');
  }
  if (s.ending === 'mapped') return main('Fue solo, y yo estaba libre. Ocupame.');
  if (s.hasMap) return main('Ahora sabe el camino. Ocupame de nuevo.');
  if (s.ending === 'fell') return sorry('Doblaba, y no le pude avisar. ¿Y si tiene el mapa?');
  if (s.ending === 'straight') return main('Ese tramo era derecho. Ocupame de nuevo y mirá.');
  if (s.ending === 'led') return main('Llegó, porque le avisé dónde doblar. Ocupame.');
  if (s.again) return main('Otra vez sin mapa: depende de mí.');
  if (s.kept) return sorry('Mi reloj se paró. El del worker, no. Que cruce.');
  if (s.kept === false) return sorry('Esta vez se frenaron los dos. Probá de nuevo.');
  return main('Un reloj lo pinto yo; el otro, el worker. Ocupame.');
}

/**
 * Lesson 13: a worker fixes the photo and, if it does not start, main does. `off`: we do as if it
 * did not. `failed`: it really did not. The rest, who already did it.
 */
export function fallbackLine(s: {
  phase: 'idle' | 'main' | 'worker';
  off: boolean;
  failed: boolean;
  worker: boolean;
  main: boolean;
}): Line {
  if (s.phase === 'worker') return main('La arregla el worker, y la página sigue.');
  if (s.phase === 'main') {
    return s.failed
      ? main('El worker no arrancó, así que la arreglo yo.')
      : main('La arreglo yo. La página no contesta, pero la foto sale.');
  }
  if (s.main && s.failed) return main('El worker no arrancó, y la foto salió igual.');
  if (s.main && s.worker) return main('Quedaron iguales. Solo que la página se trabó.');
  if (s.off) {
    return s.main
      ? main('La foto salió igual. Ahora sacá la tilde y compará.')
      : main('Sin worker, la foto me toca a mí. Probá.');
  }
  if (s.worker) return main('Listo. ¿Y si un día el worker no arranca?');
  if (s.main) return main('Ahora que la arregle el worker, y compará.');
  return main('Esta foto está vieja. Que la arregle el worker.');
}

/** Lesson 04: the same photo, fixed by each one. `size` is its name, if it is not the first. */
export function offloadLine(s: {
  phase: 'idle' | 'main' | 'worker';
  main: number | null;
  worker: number | null;
  failed: boolean;
  size: string | null;
}): Line {
  if (s.phase === 'main') return main('Estoy ocupado. La página no contesta.');
  if (s.phase === 'worker') return worker('La arreglo yo. Mirá: la página sigue.');
  if (s.failed) {
    return s.main === null
      ? sorry('El worker no arrancó. ¿La arreglo yo?')
      : main(`Me ocupó ${formatTime(s.main)}. Sin worker, me toca a mí.`);
  }
  if (s.main !== null && s.worker !== null) return offloadVerdict(s.main, s.worker);
  if (s.main !== null) return main(`Me ocupó ${formatTime(s.main)}. ¿Y si la arregla el worker?`);
  if (s.worker !== null) return main('Yo seguí atendiendo. ¿Y si la arreglo yo?');
  if (s.size) return main(`Ahora es ${s.size}. ¿Quién la arregla?`);
  return main('Arreglar esta foto es pesado. ¿Quién lo hace?');
}

function offloadVerdict(mainMs: number, workerMs: number): Line {
  if (mainMs < FELT_MS) {
    return mainMs < workerMs
      ? main('Para algo tan chico, conviene que lo haga yo.')
      : main('Es tan poco que da igual quién la arregle.');
  }
  const ratio = workerMs / mainMs;
  if (ratio > CLEARLY_MORE) return worker('Tardé más, pero tu página siguió viva.');
  if (ratio < 0.75) return worker('Tardé menos, y tu página siguió viva.');
  return worker('Tardé parecido. La diferencia es que tu página siguió viva.');
}
