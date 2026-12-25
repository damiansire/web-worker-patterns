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
  const middle = w / 2;
  const edge = 290 * k;
  const card = { x: middle, y: edge + (h - edge) * 0.44 };
  const row = { x: middle + 190 * k, y: card.y - 16 * k };
  const rowSize = 72 * k;
  const noteEnd = middle - 196 * k;
  const noteW = Math.min(320 * k, noteEnd - 20);
  return {
    shape: 'wide',
    k,
    page: { x: middle - 245 * k, y: 16 * k, w: 490 * k, h: 250 * k },
    edge,
    card,
    size: 138 * k,
    row,
    step: Math.min(86 * k, (w - 20 - rowSize / 2 - row.x) / (IN_ROW - 1)),
    rowSize,
    note: { x: noteEnd - noteW / 2, y: card.y - 16 * k, w: noteW, h: 110 * k },
    hand: { x: middle + 124 * k, y: card.y + 124 * k },
  };
}

function tall(w: number, h: number): DeskLayout {
  const k = Math.min(w / 380, h / 720);
  const middle = w / 2;
  const edge = 222 * k;
  const spare = h - 720 * k;
  const card = { x: middle, y: 494 * k + spare * 0.55 };
  const across = Math.min(w - 20, 455 * k);
  const rowSize = Math.max(44, 54 * k);
  return {
    shape: 'tall',
    k,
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
    y: under + 6 * k + (size * HUGE_SIZE * 0.782) / 2,
  };
  const noteX = card.x + 116 * k;
  return {
    shape: 'low',
    k,
    page,
    edge: 0,
    card,
    size,
    row,
    step: Math.min(rowSize * 1.4, (w - 12 - pad - rowSize / 2 - row.x) / (IN_ROW - 1)),
    rowSize,
    note: { x: (noteX + w - 12) / 2, y: under + 60 * k, w: w - 12 - noteX, h: 108 * k },
    hand: { x: card.x + 104 * k, y: card.y + 124 * k },
  };
}

/** Where the foot of the box hangs over main, in units of his drawing. */
export const HANGS_AT = 118;

export interface RoomLayout {
  page: Rect;
  /** Where main stands. */
  spot: Spot;
  /** What main says, and what comes after. */
  talk: Rect;
  /** The box that hangs over him. */
  box: Rect;
}

/** When main shows up: the page makes room for him, and what he says goes next to him. */
export function roomFor(w: number, h: number): RoomLayout {
  const desk = layoutFor(w, h);
  const { page } = desk;
  if (desk.shape === 'tall') {
    const above = page.y + page.h;
    const below = Math.max(168, 182 * desk.k);
    const spot = homeSpot(w, h, above, below);
    return {
      page,
      spot,
      talk: { x: 10, y: h - below, w: w - 20, h: below - 8 },
      box: boxAt(spot),
    };
  }
  const spot = homeSpot(w, h, 0, 0);
  const pad = Math.min(96, Math.max(14, w * 0.034));
  const column = spot.x - 128 * spot.k - pad;
  const low = desk.shape === 'low';
  const pageW = Math.min(column, h * (low ? 1.35 : 0.92));
  const pageH = low ? h * 0.54 : Math.min(pageW * 0.48, h * 0.46);
  const talkH = h * 0.32;
  const y = Math.max(10, (h - pageH - talkH) * (low ? 0.2 : 0.36));
  const x = pad + (column - pageW) / 2;
  return {
    page: { x, y, w: pageW, h: pageH },
    spot,
    talk: { x, y: y + pageH + h * 0.05, w: pad + column - x, h: talkH },
    box: boxAt(spot),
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
