import { WAY } from '../../../core/domain/bridge';
import { WalkerLook } from '../../../core/domain/workers/bridge.worker.paint';
import { WORKER_BODY } from '../story/scene/scene.art';

const [LEFT, FIRST, , RIGHT] = WAY;
/** Half the width of the deck, where it goes sideways and where it goes up. */
const HALF = 24;
const HALF_UP = 30;
/** The deck ends on land, a little before the place where he stands. */
const [FROM, TO] = [LEFT.x + 22, RIGHT.x - 22];
const PLANK = 16;
const SIDE = 11;

const [low, high] = [LEFT.y, RIGHT.y];
const [west, east] = [FIRST.x - HALF_UP, FIRST.x + HALF_UP];

const planks: string[] = [];
for (let x = FROM + PLANK; x < west; x += PLANK) planks.push(`M${x} ${low - HALF}V${low + HALF}`);
for (let x = TO - PLANK; x > east; x -= PLANK) planks.push(`M${x} ${high - HALF}V${high + HALF}`);
for (let y = high + HALF; y <= low - HALF; y += PLANK) planks.push(`M${west} ${y}H${east}`);
// The two landings, where it turns.
planks.push(`M${west} ${low - HALF}V${low + HALF}M${east} ${high - HALF}V${high + HALF}`);

const post = (x: number, y: number) => `M${x - 5} ${y}h10v26h-10z`;

/** The bridge of lesson 14, drawn by the page: it is always still. */
export const DECK = `M${FROM} ${low - HALF}H${west}V${high - HALF}H${TO}V${high + HALF}H${east}V${low + HALF}H${FROM}Z`;
export const DECK_SIDE = `M${FROM} ${low + HALF}H${east}v${SIDE}H${FROM}zM${east} ${high + HALF}H${TO}v${SIDE}H${east}z`;
export const PLANKS = planks.join('');
export const POSTS = [
  post(136, low + HALF),
  post(196, low + HALF),
  post(east - 12, low + HALF),
  post(336, high + HALF),
  post(404, high + HALF),
].join('');

/**
 * What the worker needs to paint itself: the drawing and the colors of the levels. It cannot read
 * the CSS of the page, so they go already resolved.
 */
export function walkerLook(scene: Element): WalkerLook {
  const css = getComputedStyle(scene);
  const color = (name: string) => css.getPropertyValue(name).trim();
  return {
    body: WORKER_BODY,
    dome: 'M-52 4C-52 -30 -28 -48 0 -48C28 -48 52 -30 52 4Z',
    ink: color('--ink'),
    skin: color('--jh-worker'),
    dark: color('--jh-worker-dark'),
    light: color('--jh-worker-light'),
    white: color('--jh-white'),
    hat: '#a9d99a',
    brim: color('--pp-green-3'),
    gold: color('--jh-gold'),
    cheek: '#f08d7c',
    told: color('--pp-peach'),
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
}
