import { ScriptedScene } from '../story.levels';
import { StarId } from '../story.stars';

/**
 * What each thing on the screen of a level is, in one line: the card behind the "?" button.
 * Every level lists only what it shows.
 */
export interface ScreenPart {
  /** Also picks its drawing. */
  id: 'main' | 'worker' | 'compositor' | 'box' | 'page' | 'ring' | 'tray' | 'line' | 'bars';
  name: string;
  what: string;
  /** Not a word about it until this star is won: finding it out is the level. */
  after?: StarId;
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
const COMPOSITOR: ScreenPart = {
  id: 'compositor',
  name: 'El compositor',
  what: 'Otro hilo del navegador. Mueve lo que ya está pintado.',
  after: 'saw',
};
const BOX: ScreenPart = {
  id: 'box',
  name: 'La caja',
  what: 'Un trabajo pesado: una foto para arreglar.',
};
const PAGE: ScreenPart = {
  id: 'page',
  name: 'Tu página',
  what: 'Lo que se ve y se toca. Con hielo, no contesta.',
};
const RING: ScreenPart = {
  id: 'ring',
  name: 'El aro de la esquina',
  what: 'Se vacía a medida que main vuelve.',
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

const SCREEN_PARTS: Readonly<Record<ScriptedScene, readonly ScreenPart[]>> = {
  prologue: [MAIN, WORKER, BOX, PAGE, RING, BARS],
  counter: [MAIN, WORKER, BOX, PAGE, RING, TRAY, BARS],
  queue: [MAIN, WORKER, BOX, PAGE, RING, TRAY, LINE, BARS],
  fan: [MAIN, WORKER, COMPOSITOR, BOX, PAGE, RING, BARS],
};

/** The ones there are to explain, with these stars won. */
export const partsOf = (scene: ScriptedScene, won: readonly StarId[]) =>
  SCREEN_PARTS[scene].filter(({ after }) => !after || won.includes(after));
