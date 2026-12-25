import { ScriptedScene } from '../story.levels';

/**
 * What each thing on the screen of a level is, in one line: the card behind the "?" button.
 * Every level lists only what it shows.
 */
export interface ScreenPart {
  /** Also picks its drawing. */
  id: 'main' | 'worker' | 'box' | 'page' | 'tray' | 'line' | 'bars';
  name: string;
  what: string;
}

const MAIN: ScreenPart = {
  id: 'main',
  name: 'Main',
  what: 'El hilo principal de tu página. Hace una cosa por vez.',
};
const WORKER: ScreenPart = {
  id: 'worker',
  name: 'El worker',
  what: 'Otro hilo. Trabaja aparte y no puede tocar la página.',
};
const BOX: ScreenPart = {
  id: 'box',
  name: 'La caja',
  what: 'Un trabajo pesado: contar números primos.',
};
const PAGE: ScreenPart = {
  id: 'page',
  name: 'Tu página',
  what: 'Lo que se ve y se toca. Con hielo, no contesta.',
};
const TRAY: ScreenPart = {
  id: 'tray',
  name: 'La bandeja',
  what: 'Lo que espera a que main se desocupe.',
};
const LINE: ScreenPart = {
  id: 'line',
  name: 'La raya',
  what: '0,2 segundos: hasta ahí, una página contesta bien.',
};
const BARS: ScreenPart = {
  id: 'bars',
  name: 'Las dos barras',
  what: 'Qué hizo cada uno, segundo a segundo. Todo medido.',
};

export const SCREEN_PARTS: Readonly<Record<ScriptedScene, readonly ScreenPart[]>> = {
  prologue: [MAIN, WORKER, BOX, PAGE, BARS],
  counter: [MAIN, WORKER, BOX, PAGE, TRAY, BARS],
  queue: [MAIN, WORKER, BOX, PAGE, TRAY, LINE, BARS],
  fan: [MAIN, WORKER, BOX, PAGE, BARS],
};
