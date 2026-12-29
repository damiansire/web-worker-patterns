import type { ScriptedScene } from '../story.levels';
import { secs } from '../story.taps';
import { LONG_MS } from './level.beats';
import { fewestFor } from './level.slices';

/**
 * How a level went, as one number that was measured while it was played. The next time it is said
 * beside the new one: that is what there is to do better, and none of them is about being quick.
 */
export interface Marks {
  /** In a few words, to go by the bars. */
  text(mark: number): string;
  /**
   * What main says when it is over. `last` is null for whoever finished the level before these
   * were written down.
   */
  compare(now: number, last: number | null): string;
}

/** A mark that is a time: the less, the better, and with none at all there is nothing left to do. */
const time =
  (is: (ms: number) => string, was: (ms: number) => string): Marks['compare'] =>
  (now, last) => {
    const next = now ? '¿Habrá otra forma?' : 'Mejor no se puede.';
    if (last === null) return `${is(now)}. ${next}`;
    if (!now === !last && secs(now) === secs(last)) {
      return `${is(now)}, como la vez pasada. ${next}`;
    }
    return `${is(now)}. La vez pasada${now && last ? `, ${secs(last)}` : was(last)}.`;
  };

/** The fewest pieces that hold the line, with a photo that takes as long as these. */
export const FEWEST = fewestFor(LONG_MS);
const HITS = ['ninguna', 'una', 'las dos'];

export const MARKS: Readonly<Record<ScriptedScene, Marks>> = {
  /** How long main left you waiting. */
  prologue: {
    text: (ms) => (ms ? `${secs(ms)} sin contestarte` : 'main siempre libre'),
    compare: time(
      (ms) => (ms ? `Estuve ${secs(ms)} sin atenderte` : 'Estuve siempre libre'),
      (ms) => (ms ? ` te dejé ${secs(ms)} esperando` : ', nada'),
    ),
  },
  /** How long one of the clocks was stopped. */
  counter: {
    text: (ms) => (ms ? `${secs(ms)} sin un tic` : 'ningún reloj paró'),
    compare: time(
      (ms) => (ms ? `Un reloj paró ${secs(ms)}` : 'Ningún reloj paró'),
      (ms) => (ms ? `, uno paró ${secs(ms)}` : ', ninguno'),
    ),
  },
  /** In how many pieces no touch could pass the line. */
  queue: {
    text: (pieces) => `${pieces} pedazos`,
    compare(pieces, last) {
      const next = pieces > FEWEST ? '¿Y con menos?' : 'Menos no se puede.';
      if (last === null) return `Alcanzó con ${pieces} pedazos. ${next}`;
      if (pieces === last) return `Alcanzó con ${pieces}, como la vez pasada. ${next}`;
      if (pieces > last) return `Alcanzó con ${pieces} pedazos. La vez pasada bastaron ${last}.`;
      return `Alcanzó con ${pieces} pedazos. La vez pasada, ${last}. ${next}`;
    },
  },
  /** How many of the two questions were answered right the first time. */
  fan: {
    text: (hits) => `acertaste ${HITS[hits]}`,
    compare(hits, last) {
      const is = `${hits ? 'Acertaste' : 'No acertaste'} ${HITS[hits]}`;
      const next = ['¿Va otra?', '¿Y las dos?', 'Mejor no se puede.'][hits];
      if (last === null) return `${is}. ${next}`;
      if (hits === last) return `${is}, como la vez pasada.`;
      return `${is}. La vez pasada, ${HITS[last]}.`;
    },
  },
};
