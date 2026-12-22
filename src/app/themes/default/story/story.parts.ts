import { ScriptedScene } from './story.levels';

/**
 * What each thing on a level screen is, in plain words: the card behind the
 * "¿Qué es cada cosa?" button. Pure data: every level lists only what it shows.
 */
export interface ScreenPart {
  /** Also picks the color of its mark. */
  id:
    | 'main'
    | 'worker'
    | 'balls'
    | 'block'
    | 'clock'
    | 'board'
    | 'fan'
    | 'threads'
    | 'queue'
    | 'code';
  name: string;
  what: string;
}

const MAIN: ScreenPart = {
  id: 'main',
  name: 'Main, el hilo principal',
  what: 'Corre el código de la página, la dibuja y atiende cada clic. Hay uno solo y hace de a una cosa por vez.',
};
const WORKER: ScreenPart = {
  id: 'worker',
  name: 'El worker',
  what: 'Otro hilo, con su propio archivo de código. Entra por la puerta, trabaja aparte y le habla a main con mensajes.',
};
const BALLS: ScreenPart = {
  id: 'balls',
  name: 'Las pelotas',
  what: 'Lo que main atiende mientras está libre: clics, scroll y animaciones. Si se congela, las suelta.',
};
const BLOCK: ScreenPart = {
  id: 'block',
  name: 'El bloque que cae',
  what: 'Un trabajo largo. Quien lo tiene encima no puede hacer nada más hasta terminarlo.',
};
const CLOCK: ScreenPart = {
  id: 'clock',
  name: 'El reloj y el pulso de la pared',
  what: 'Los dibuja main. Si se frenan, es que main está congelado.',
};
const THREADS: ScreenPart = {
  id: 'threads',
  name: 'Hilos del navegador',
  what: 'Un renglón por hilo, con lo que hizo segundo a segundo. Lo más nuevo está a la derecha.',
};
const QUEUE: ScreenPart = {
  id: 'queue',
  name: 'La fila de tareas',
  what: 'Lo que llegó mientras main estaba ocupado y espera su turno. En inglés, el event loop es quien la recorre.',
};
const CODE: ScreenPart = {
  id: 'code',
  name: 'El código',
  what: 'El código de lo que acaba de pasar en la escena. Se puede ver en JavaScript o en Angular.',
};
const board = (what: string): ScreenPart => ({ id: 'board', name: 'El tablero', what });

export const SCREEN_PARTS: Record<ScriptedScene, readonly ScreenPart[]> = {
  prologue: [MAIN, WORKER, BALLS, BLOCK, CLOCK, THREADS, QUEUE, CODE],
  counter: [
    MAIN,
    WORKER,
    board('Cuántos tics se marcaron: es la cuenta de setInterval.'),
    BLOCK,
    CLOCK,
    THREADS,
    QUEUE,
    CODE,
  ],
  queue: [
    MAIN,
    BLOCK,
    board('Cuántos clics hiciste mientras main estaba congelado.'),
    QUEUE,
    CLOCK,
    THREADS,
    CODE,
  ],
  fan: [
    MAIN,
    WORKER,
    {
      id: 'fan',
      name: 'El ventilador y el compositor',
      what: 'Gira con una animación CSS. No la mueve main: la mueve el compositor, otro hilo que ya trae el navegador.',
    },
    BLOCK,
    CLOCK,
    THREADS,
    CODE,
  ],
};
