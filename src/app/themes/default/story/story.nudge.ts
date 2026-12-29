import type { WritableSignal } from '@angular/core';
import type { Call } from './scene/scene';
import { createPace, readingMs } from './story.pace';

/**
 * What main says when it has been your turn for a good while and nothing happens. The first time he
 * calls you, with what he waits for; much later, that there is no hurry. Never a third time, and never
 * doing it for you. Pure logic: how he calls you is drawn by `scene/scene.idle.ts`.
 */
export type Nudges = readonly [calls: string, waits: string];
/** Over a question there is something to think about: only once, much later, and to take the fear away. */
export const THINK_IT_OVER = 'Pensalo con calma. Si le errás, no pasa nada.';
/** With a star for the first answer, something does happen: he keeps it for another go. */
export const THERE_IS_ANOTHER_GO = 'Pensalo con calma. Si le errás, hay revancha.';
/** The same in "Seis cajas", with a box in the air. */
export const THINK_OF_THE_BOX = 'Pensalo con calma. Esta caja no tiene apuro.';
const THINKING: ReadonlySet<string> = new Set([
  THINK_IT_OVER,
  THERE_IS_ANOTHER_GO,
  THINK_OF_THE_BOX,
]);

/** The box hangs and it is up to you to let it go: each level with its own joke. */
export const BOX_NUDGES = {
  prologue: [
    'Toc, toc. ¿Me la soltás? Ya entré en calor.',
    'Cuando quieras. La foto ya esperó años.',
  ],
  counter: [
    'Toc, toc. ¿La soltás? Mis luces están listas.',
    'Cuando quieras. Acá nadie mira el reloj.',
  ],
  queue: ['Toc, toc. ¿La soltás? Mi bandeja está vacía.', 'Sin apuro: no hay nadie en la fila.'],
} satisfies Record<string, Nudges>;

/** Somebody has to knock at the door of the workers. He shows how, on the glass of your screen. */
export const DOOR_NUDGES: Nudges = [
  'Así: toc, toc. Pero en la puerta.',
  'Sin apuro: el worker duerme la siesta.',
];

/** In "Conocé a main", for each thing that he asks for. */
export const INTRO_NUDGES = {
  greet: ['Toc, toc. ¿Hay alguien del otro lado?', 'Sin apuro: esperar tus toques es mi trabajo.'],
  code: ['Toc, toc. ¿Me lo pasás? Prometo no doblarlo.', 'Cuando quieras. El código no se enfría.'],
  // From here on he has the stamp in his hand.
  heart: [
    'Ya tengo el sello. Falta un toque en el corazón.',
    'Sin apuro. El corazón no se va a ningún lado.',
  ],
  five: [
    '¿Me mandás varias? Dale, que me la banco.',
    'Cuando quieras. Mientras, le saco brillo al sello.',
  ],
  box: ['¿Me das la caja? Ya junté coraje.', 'Tranqui. La caja no se cansa de colgar.'],
  // With the box in his arms he can't talk: nobody says these.
  busy: ['Sigue ocupado. Tocá el corazón, vas a ver.', 'Aguanta. Tocá el corazón cuando quieras.'],
} satisfies Record<string, Nudges>;

/** In "Seis cajas", with the page ready to be tried. */
export const TRAVEL_NUDGES: Nudges = [
  'Toc, toc. ¿Viajamos? El botón ya funciona.',
  'Cuando quieras. El avión te espera.',
];

/** Without anybody doing anything: until he calls, and from there until he says that he waits. */
export const NUDGE_MS: readonly number[] = [20_000, 28_000];
export const THINKING_MS: readonly number[] = [35_000];
/** Once there was time to read it, it stays a bit longer, and he asks again as he did at first. */
const LINGER_MS = 1200;

/**
 * What he does when he says it, the number `n` from 0: he knocks on the glass, and later he plays,
 * because he can wait. Whoever is thinking isn't called: he only hops, to say it.
 */
export function wayToCall(text: string, n: number): Call {
  if (n) return 'play';
  return THINKING.has(text) ? 'jump' : 'knock';
}

/** Main's calls while it is your turn, over what he had asked for, that comes back after each one. */
export interface Calls {
  /** It is your turn, and he has this to say if it takes long: each one after that many ms. */
  start(nudges: readonly string[], after?: readonly number[]): void;
  /** You did something, even if it wasn't that: it counts from zero again. */
  stir(): void;
  /** It isn't your turn any more. */
  stop(): void;
  pause(): void;
  resume(): void;
}

export function createCalls<L>({
  line,
  before,
  call,
  can = () => true,
}: {
  /** What is in the bubble, and what was there before. */
  line: WritableSignal<L | null>;
  before?: WritableSignal<L | null>;
  /** Says it, the number `n` from 0, and calls you. */
  call: (text: string, n: number) => void;
  /** He isn't at something else. */
  can?: () => boolean;
}): Calls {
  const pace = createPace();
  let nudges: readonly string[] | null = null;
  let after = NUDGE_MS;
  let said = 0;
  let asked: { line: L | null; before: L | null } | null = null;

  const askAgain = () => {
    if (!asked) return;
    line.set(asked.line);
    before?.set(asked.before);
    asked = null;
  };
  const count = async () => {
    pace.stop(); // what was being counted never ends
    askAgain();
    while (nudges && said < nudges.length) {
      await pace.wait(after[said]);
      // There is no point in calling an empty room.
      if (document.hidden || !can()) continue;
      const text = nudges[said];
      const now = { line: line(), before: before?.() ?? null };
      call(text, said++);
      asked = now;
      await pace.wait(readingMs(text) + LINGER_MS);
      askAgain();
    }
  };

  return {
    start(theirs, when = NUDGE_MS) {
      nudges = theirs;
      after = when;
      said = 0;
      void count();
    },
    stir() {
      if (nudges) void count();
    },
    stop() {
      nudges = null;
      pace.stop();
      askAgain();
    },
    pause: () => pace.pause(),
    resume: () => pace.resume(),
  };
}
