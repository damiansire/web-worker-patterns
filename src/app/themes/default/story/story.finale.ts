import type { Tally } from './story.save';

/** What is said at the end of the story, with the real numbers of whoever played it. */

const times = (n: number) => (n === 1 ? '1 vez' : `${n.toLocaleString('es')} veces`);

/** «0,7 segundos», «14 segundos»: a decimal only while it says something. */
export function seconds(ms: number): string {
  const s = ms / 1000;
  const text = s.toLocaleString('es', { maximumFractionDigits: s < 9.95 ? 1 : 0 });
  return `${text} ${text === '1' ? 'segundo' : 'segundos'}`;
}

/** What main says next to the twelve stars. */
export function mainRemembers({ touches, freezes, frozenMs }: Tally): string {
  if (!touches && !freezes) return '¡Las juntaste todas!';
  if (!freezes) return `Me tocaste ${times(touches)}.`;
  const total = `En\xa0total, ${seconds(frozenMs)}.`;
  return touches
    ? `Me tocaste ${times(touches)} y me trabaste ${freezes.toLocaleString('es')}. ${total}`
    : `Me trabaste ${times(freezes)}. ${total}`;
}

/** «3 millones», «850 mil»: how many things went in the pile. */
export function howMany(things: number): string {
  if (things < 1_000_000) return `${Math.round(things / 1000).toLocaleString('es')} mil`;
  const text = (things / 1_000_000).toLocaleString('es', { maximumFractionDigits: 1 });
  return `${text} ${text === '1' ? 'millón' : 'millones'}`;
}
