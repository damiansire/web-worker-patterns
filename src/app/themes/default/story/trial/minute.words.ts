import { secs, times } from '../story.taps';
import { PHOTO_NAMES } from '../photo/photo.print';
import { Card, TAPS } from './minute.desk';

/** Everything that is read in "Un minuto". Until main shows up nobody talks: they are notes. */

export const START = 'Cada tarjeta es algo que pide la página. Tocala.';
export const IT_CHANGED = '¿Viste? La página cambia recién cuando terminás.';
export const HUGE = '¡Uf, arreglar una foto! Tocala hasta terminar.';
export const IT_GROWS = 'No te suelta, y la fila crece.';
export const NO_ANSWER = 'Mientras la arreglás, la página no contesta.';
export const ONE_BY_ONE = 'Ahora sí: una por una, en orden.';
export const NOT_YET = 'Todavía no: primero la que tenés en las manos.';
export const ANOTHER = '¡Otra foto!';
export const TAKEN = 'Se la llevó. Vos seguí con lo tuyo.';
export const IT_IS_BACK = 'Volvió arreglada, y también hace fila.';
export const PUT_IT = 'Ponela en la página: eso te toca a vos.';
export const IT_BROKE = 'La mano no pudo. Te toca arreglarla a vos.';

/** The violet hand, before taking the photo. */
export const GIVE_IT_TO_ME = '¡Dejámela!';

export const ALL_DAY = 'Yo hago esto todo el día.';
export const DARE = 'Soy main. Soltame la foto y tocá la página.';
export const THE_HAND = 'La mano violeta es un worker: otro hilo. Trabaja mientras yo atiendo.';

/** Main, once he is done with the real one. */
export function afterBlock(ms: number, touches: number): string {
  return touches
    ? `Estuve ${secs(ms)}. Tocaste ${times(touches)} y recién ahora me entero.`
    : `Estuve ${secs(ms)} con eso. La página no contestó.`;
}

/** For whoever listens to the screen instead of looking at it. */
export function labelOf(card: Card, taps: number): string {
  switch (card.kind) {
    case 'heart':
      return 'Un corazón';
    case 'key':
      return card.label ? `La letra ${card.label}` : 'Un espacio';
    case 'poke':
      return 'Un toque en la página';
    case 'huge':
      return `Arreglar una foto, ${PHOTO_NAMES[card.picture]}: ${taps} de ${TAPS}`;
    case 'answer':
      return `La foto arreglada: ${PHOTO_NAMES[card.picture]}`;
  }
}
