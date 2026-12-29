import type { Tally } from './story.save';

/** What is said once the levels are over, with the real numbers of whoever played them. */

const times = (n: number) => (n === 1 ? '1 vez' : `${n.toLocaleString('es')} veces`);

/** «0,7 segundos», «14 segundos»: a decimal only while it says something. */
export function seconds(ms: number): string {
  const s = ms / 1000;
  const text = s.toLocaleString('es', { maximumFractionDigits: s < 9.95 ? 1 : 0 });
  return `${text} ${text === '1' ? 'segundo' : 'segundos'}`;
}

/**
 * What main says when the plane takes off, about all that was done to him. `whole`: there is no
 * level left. Null with nothing to tell.
 */
export function farewell({ touches, freezes }: Tally, whole: boolean): string | null {
  const said = [
    ...(whole ? ['¡Llegaste al final!'] : []),
    ...(touches && freezes
      ? [`Me tocaste ${times(touches)} y me trabaste ${freezes.toLocaleString('es')}.`]
      : touches
        ? [`Me tocaste ${times(touches)}.`]
        : freezes
          ? [`Me trabaste ${times(freezes)}.`]
          : []),
  ];
  return said.join(' ') || null;
}

/** «3 millones», «850 mil»: how many things went in the pile. */
export function howMany(things: number): string {
  if (things < 1_000_000) return `${Math.round(things / 1000).toLocaleString('es')} mil`;
  const text = (things / 1_000_000).toLocaleString('es', { maximumFractionDigits: 1 });
  return `${text} ${text === '1' ? 'millón' : 'millones'}`;
}
