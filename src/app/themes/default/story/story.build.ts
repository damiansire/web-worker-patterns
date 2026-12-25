import type { MainPose } from './story-figure.component';

/**
 * «Armá tu primer worker»: five strips of paper, shuffled, that go in the order in which things
 * happen. Each one that is placed does what it says, and what is still missing shows: the worker
 * sits and waits. Pure logic and the words; the screen is `story-build.component.ts`.
 */

export type StripId = 'create' | 'send' | 'throw' | 'answer' | 'show';

export interface Strip {
  id: StripId;
  /** Which of the two files it goes in. */
  file: 'page' | 'worker';
  does: string;
  /** The part of the code that does it. `{…}` is what is folded. */
  code: string;
  /** What main says once it is placed: what is missing now. */
  then: string;
  /** How he looks while he says it. */
  face: MainPose;
  /** What he says when it is too soon for it, whatever is missing. */
  early: string;
}

/** In the order in which things happen. */
export const STRIPS: readonly Strip[] = [
  {
    id: 'create',
    file: 'page',
    does: 'Creá el worker',
    code: "new Worker('worker.js')",
    then: 'Ahí está. Se sentó: nadie le pidió nada.',
    face: 'watch',
    early: '',
  },
  {
    id: 'send',
    file: 'page',
    does: 'Mandale un mensaje',
    code: 'worker.postMessage(60_000_000)',
    then: 'Le llegó, pero no sabe qué hacer.',
    face: 'doubt',
    early: '¿A quién? Todavía no hay worker.',
  },
  {
    id: 'throw',
    file: 'worker',
    does: 'Cuando llega, tirá dados',
    code: 'onmessage = (mensaje) => {…}',
    then: 'Los tiró todos, y no nos dijo nada.',
    face: 'sorry',
    early: '¿Cuántos? Todavía no le llegó nada.',
  },
  {
    id: 'answer',
    file: 'worker',
    does: 'Contestá',
    code: 'postMessage(seises)',
    then: 'Contestó, y nadie abrió el mensaje.',
    face: 'peek',
    early: '¿Contestar qué? Todavía no tiró.',
  },
  {
    id: 'show',
    file: 'page',
    does: 'Mostrá la respuesta',
    code: 'worker.onmessage = (mensaje) => {…}',
    then: '',
    face: 'glad',
    early: 'Todavía no hay ninguna respuesta.',
  },
];

export const FILE_NAME = { page: 'index.html', worker: 'worker.js' } as const;

export const WHAT_TO_DO = 'Ponelas en el orden en que pasan.';
export const LET_US_SEE = 'A ver…';
export const NOT_HERE = 'Acá no quiso arrancar. Llevate el archivo igual.';
/** The second sentence, all in one line. */
export const DOUBLE_CLICK = 'Así, con doble clic no arranca. El\xa0que\xa0te\xa0llevás,\xa0sí.';
export const TAKEN = 'Está en tus descargas. Abrilo y tocá los botones.';
export const TAKEN_ON_A_PHONE = 'Está en tus descargas. Abrilo en una compu.';

/** The five of them, shuffled: none is where it goes. */
export function dealStrips(random: () => number): readonly Strip[] {
  for (;;) {
    const deal = [...STRIPS];
    for (let i = deal.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [deal[i], deal[j]] = [deal[j], deal[i]];
    }
    if (deal.every((strip, i) => strip !== STRIPS[i])) return deal;
  }
}

/** Whether `strip` is the one that goes now, with `placed` of them already in their place. */
export const isNext = (strip: Strip, placed: number) => STRIPS[placed] === strip;

/** From top to bottom: the placed ones, in order, and then the others as they were dealt. */
export function rowsOf(deal: readonly Strip[], placed: number): readonly Strip[] {
  const inPlace = STRIPS.slice(0, placed);
  return [...inPlace, ...deal.filter((strip) => !inPlace.includes(strip))];
}
