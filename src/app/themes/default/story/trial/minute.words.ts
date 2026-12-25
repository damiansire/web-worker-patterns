import { secs, times } from '../story.taps';
import { Card, firstPrimes, TAPS } from './minute.desk';

/** Everything that is read in "Un minuto". Until main shows up nobody talks: they are notes. */

export const START = 'Cada tarjeta es algo que pide la página. Tocala.';
export const IT_CHANGED = '¿Viste? La página cambia recién cuando terminás.';
export const HUGE = '¡Uf, una enorme! Tocala hasta terminar.';
export const IT_GROWS = 'No te suelta, y la fila crece.';
export const NO_ANSWER = 'Mientras contás, la página no contesta.';
export const ONE_BY_ONE = 'Ahora sí: una por una, en orden.';
export const NOT_YET = 'Todavía no: primero la que tenés en las manos.';
export const ANOTHER = '¡Otra enorme!';
export const TAKEN = 'Se la llevó. Vos seguí con lo tuyo.';
export const IT_IS_BACK = 'Volvió la respuesta, y también hace fila.';
export const PUT_IT = 'Ponela en la página: eso te toca a vos.';
export const IT_BROKE = 'La mano no pudo. Te toca contar a vos.';

/** The violet hand, before taking the huge one. */
export const GIVE_IT_TO_ME = '¡Dejámela!';

export const ALL_DAY = 'Yo hago esto todo el día.';
export const DARE = 'Soy main. Soltame una enorme y tocá la página.';
export const THE_HAND = 'La mano violeta es un worker: otro hilo. Cuenta mientras yo atiendo.';

/** Main, once he is done with the real one. */
export function afterBlock(ms: number, touches: number): string {
  return touches
    ? `Estuve ${secs(ms)}. Tocaste ${times(touches)} y recién ahora me entero.`
    : `Estuve ${secs(ms)} con eso. La página no contestó.`;
}

export const totalText = (total: number): string => total.toLocaleString('es-AR');

const PRIMES = firstPrimes(TAPS);
export const primeAt = (tap: number): number => PRIMES[tap - 1];

/** For whoever listens to the screen instead of looking at it. */
export function labelOf(card: Card, counted: number): string {
  switch (card.kind) {
    case 'heart':
      return 'Un corazón';
    case 'key':
      return `La letra ${card.label}`;
    case 'poke':
      return 'Un toque en la página';
    case 'huge':
      return `Contar primos, una enorme: ${counted} de ${TAPS}`;
    case 'answer':
      return `La respuesta: ${totalText(card.total)} primos`;
  }
}
