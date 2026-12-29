import { MAIN_AT } from '../scene/scene.art';
import { boxSize } from '../scene/scene.box';
import { homeSpot, Spot } from '../story.home';

/**
 * Where everything goes in "Un minuto", in px from the corner of the stage. The page is above and
 * the desk below, with the card that has to be done in the middle and the row that waits next to
 * it. On a phone on its side there is no room for one above the other: the page goes on the left.
 * Pure logic.
 */
export interface At {
  x: number;
  y: number;
}
export interface Rect extends At {
  w: number;
  h: number;
}

export type Shape = 'wide' | 'tall' | 'low';

export interface DeskLayout {
  shape: Shape;
  /** What a unit of the drawing measures. */
  k: number;
  /** The same, for what goes around the card: on a very wide screen it is bigger. */
  around: number;
  page: Rect;
  /** From where on it is desk. */
  edge: number;
  /** The middle of the card that has to be done, and its side. */
  card: At;
  size: number;
  /** The middle of the first one that waits, how far the next one is, and their side. */
  row: At;
  step: number;
  rowSize: number;
  /** The middle of the note. */
  note: Rect;
  /** The wrist of the right hand. The left one is on the other side of the card. */
  hand: At;
}

/** Under this height, the page and the desk go side by side. */
const LOW = 430;
/** How many are seen whole in the row. */
const IN_ROW = 5;

/** The huge one, against the others: it takes the whole desk. */
export const HUGE_SIZE = 1.86;

export function shapeFor(w: number, h: number): Shape {
  if (w < h * 1.15) return 'tall';
  return h < LOW ? 'low' : 'wide';
}

export function layoutFor(w: number, h: number): DeskLayout {
  const shape = shapeFor(w, h);
  if (shape === 'tall') return tall(w, h);
  return shape === 'low' ? low(w, h) : wide(w, h);
}

function wide(w: number, h: number): DeskLayout {
  const k = Math.min(h / 620, w / 1080);
  // With table left over at the sides, the page and what is around the card take it.
  const spare = Math.min(0.4, w / (1080 * k) - 1);
  const around = k * (1 + spare * 0.6);
  const pageW = Math.min(490 * (1 + spare), 600) * k;
  const middle = w / 2;
  const edge = 290 * k;
  const card = { x: middle, y: edge + (h - edge) * 0.44 };
  // The row starts next to the huge one, and there is always some table after it.
  const from = middle + 154 * k;
  const room = w - from - (24 + 9 * k + 60 * k * spare);
  const rowSize = Math.min(72 * around, room / 5.4);
  const row = { x: from + rowSize / 2, y: card.y - 16 * k };
  const noteEnd = middle - 196 * k;
  const noteW = Math.min(320 * around, noteEnd - 20);
  return {
    shape: 'wide',
    k,
    around,
    page: { x: middle - pageW / 2, y: 16 * k, w: pageW, h: 250 * k },
    edge,
    card,
    size: 138 * k,
    row,
    step: Math.min(86 * around, (room - rowSize) / (IN_ROW - 1)),
    rowSize,
    note: { x: noteEnd - noteW / 2, y: card.y - 16 * k, w: noteW, h: 110 * k },
    hand: { x: middle + 124 * k, y: card.y + 124 * k },
  };
}

/** What the page needs, in px, for its photos to be told apart and for their button to fit on them. */
const PAGE_H = 150;
/** Two lines of the note, and what the huge one is high against its side. */
const NOTE_H = 40;
const HUGE_H = HUGE_SIZE * 0.782;

function tall(w: number, h: number): DeskLayout {
  const k = Math.min(w / 380, h / 720);
  if (194 * k < PAGE_H) return short(w, h);
  const middle = w / 2;
  const edge = 222 * k;
  const spare = h - 720 * k;
  const card = { x: middle, y: 494 * k + spare * 0.55 };
  const across = Math.min(w - 20, 455 * k);
  const rowSize = Math.max(44, 54 * k);
  return {
    shape: 'tall',
    k,
    around: k,
    page: { x: middle - across / 2, y: 10 * k, w: across, h: 194 * k },
    edge,
    card,
    size: 150 * k,
    row: { x: middle - across / 2 + 10 * k + rowSize / 2, y: edge + 50 * k },
    step: (across - 20 * k - rowSize) / (IN_ROW - 1),
    rowSize,
    note: { x: middle, y: edge + 126 * k + spare * 0.2, w: 340 * k, h: 60 * k },
    hand: { x: middle + 118 * k, y: card.y + 132 * k },
  };
}

/** Upright and low: the page keeps its height, and the desk is as close to it as it gets. */
function short(w: number, h: number): DeskLayout {
  const page = { x: 8, y: 8, w: w - 16, h: Math.min(PAGE_H, h * 0.35) };
  const edge = page.y + page.h + 8;
  const k = (h - edge) / 498;
  const pad = 9 * k;
  const rowSize = Math.max(44, 54 * k);
  const row = { x: page.x + pad + rowSize / 2, y: edge + 8 + pad + rowSize / 2 };
  const note = { x: w / 2, y: row.y + rowSize / 2 + pad + 2 + NOTE_H / 2, w: w - 24, h: NOTE_H };
  const size = Math.max(80, 150 * k);
  const card = { x: w / 2, y: note.y + NOTE_H / 2 + 4 + (size * HUGE_H) / 2 };
  return {
    shape: 'tall',
    k,
    around: k,
    page,
    edge,
    card,
    size,
    row,
    step: (page.w - pad * 2 - rowSize) / (IN_ROW - 1),
    rowSize,
    note,
    hand: { x: card.x + 118 * k, y: card.y + 132 * k },
  };
}

function low(w: number, h: number): DeskLayout {
  const k = Math.min(h / 330, w / 760);
  const page = { x: 10, y: 10, w: Math.min(w * 0.4, 330 * k), h: h - 20 };
  const from = page.x + page.w + 14;
  const size = 108 * k;
  const rowSize = Math.max(44, 52 * k);
  const pad = 9 * k;
  const row = { x: from + pad + rowSize / 2, y: 10 + pad + rowSize / 2 };
  const under = row.y + rowSize / 2 + pad;
  const card = {
    x: from + (w - from) * 0.36,
    y: under + 6 * k + (size * HUGE_H) / 2,
  };
  const noteX = card.x + 122 * k;
  return {
    shape: 'low',
    k,
    around: k,
    page,
    edge: 0,
    card,
    size,
    row,
    step: Math.min(rowSize * 1.4, (w - 12 - pad - rowSize / 2 - row.x) / (IN_ROW - 1)),
    rowSize,
    // Right under the row: lower, the arm that brings the photo would go over it.
    note: { x: (noteX + w - 12) / 2, y: under + 55 * k, w: w - 12 - noteX, h: 108 * k },
    hand: { x: card.x + 104 * k, y: card.y + 124 * k },
  };
}

/** Where the foot of the box hangs over main, in units of his drawing. */
export const HANGS_AT = 118;
/**
 * On a phone on its side there is no room below, and his buttons go on his other side (`.min-go`):
 * how far from him they start, in units, and how wide they are with some air after them, in px.
 */
export const GO_UNITS = 142;
export const GO_PX = 164 + 12;

export interface RoomLayout {
  /** On which side of main is what he says. */
  side: 'left' | 'below' | 'right';
  page: Rect;
  /** Where main stands. */
  spot: Spot;
  /** What main says, and what comes after. */
  talk: Rect;
  /** The box that hangs over him. */
  box: Rect;
  /** Where the violet hand holds its ball of thread, once it comes back. */
  yarn: At;
  /** There is room on the floor for his. */
  his: boolean;
}

/** What the buttons take at the bottom of a low phone, and what the violet hand brings under the page. */
const BUTTONS_H = 60;
const YARN_H = 66;

/** When main shows up: the page makes room for him, and what he says goes next to him. */
export function roomFor(w: number, h: number): RoomLayout {
  const desk = layoutFor(w, h);
  const { page } = desk;
  if (desk.shape === 'tall' && page.h <= PAGE_H) {
    // Below him there is no room for his words: he goes to one side, and they go to the other.
    const from = page.y + page.h;
    const k = (h - from - BUTTONS_H) / 524;
    const spot = { k, x: page.x + 126 * k, y: h - BUTTONS_H - 30 * k };
    const x = spot.x + 126 * k + 18;
    return {
      side: 'right',
      page,
      spot,
      talk: { x, y: from + YARN_H, w: w - 8 - x, h: h - BUTTONS_H - from - YARN_H - 4 },
      box: boxAt(spot),
      yarn: { x: x + 88, y: from + YARN_H / 2 + 3 },
      his: false,
    };
  }
  if (desk.shape === 'tall') {
    const above = page.y + page.h;
    const below = Math.max(168, 182 * desk.k);
    const spot = { ...homeSpot(w, h, above, below), x: w * 0.44 };
    return {
      side: 'below',
      page,
      spot,
      talk: { x: 10, y: h - below, w: w - 20, h: below - 8 },
      box: boxAt(spot),
      yarn: { x: w - 100 * desk.k, y: spot.y - 236 * spot.k },
      his: true,
    };
  }
  const low = desk.shape === 'low';
  // As big as at the home, but not where he stands there: that depends on its page and on its rope.
  const { k, y: feet } = homeSpot(w, h, 0, 0);
  const side = low ? GO_UNITS * k + GO_PX : 0;
  const spot = { k, x: Math.min(w * 0.62, w - side), y: feet };
  const pad = Math.min(96, Math.max(14, w * 0.034));
  const column = spot.x - 128 * spot.k - pad;
  const pageW = Math.min(column, h * (low ? 1.35 : 0.92));
  const pageH = low ? h * 0.54 : Math.min(pageW * 0.48, h * 0.46);
  const talkH = h * 0.32;
  const y = Math.max(10, (h - pageH - talkH) * (low ? 0.2 : 0.36));
  const x = pad + (column - pageW) / 2;
  return {
    side: 'left',
    page: { x, y, w: pageW, h: pageH },
    spot,
    talk: { x, y: y + pageH + h * 0.05, w: pad + column - x, h: talkH },
    box: boxAt(spot),
    // On a phone on its side, over the buttons.
    yarn: low
      ? { x: spot.x + 128 * spot.k + 62 * desk.k, y: h * 0.25 }
      : { x: spot.x + 268 * spot.k, y: spot.y - 212 * spot.k },
    his: !low,
  };
}

function boxAt({ k, x, y }: Spot): Rect {
  const { w, h } = boxSize({ words: [] });
  return { x: x - (w / 2) * k, y: y - (MAIN_AT.y - HANGS_AT + h) * k, w: w * k, h: h * k };
}

/** The place number `n` of the row that waits, from 0. Whoever doesn't fit goes over the last one. */
export function rowAt({ row, step }: DeskLayout, n: number): At {
  return { x: row.x + Math.min(n, IN_ROW - 1) * step, y: row.y };
}
