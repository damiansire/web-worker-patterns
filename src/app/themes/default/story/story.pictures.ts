import { INTRO_ID, MINUTE_ID, PROLOGUE_ID, SIX_ID } from './story.levels';
import { BUILD_ID, ONE_MORE_ID } from './story.next-step';

/**
 * The little drawing of each level and lesson in the list, in a 32 x 32 box: what you handle
 * in it, so the list is recognized without reading. Each piece is `[fill, path]`; the colors
 * mean the same as everywhere: peach is main, violet is the worker, black is the heavy job.
 */
export type PictureFill = 'main' | 'worker' | 'job' | 'paper' | 'sand' | 'gold' | 'mint' | 'line';
export type Picture = readonly (readonly [PictureFill, string])[];

const box = (x: number, y: number, size: number): readonly [PictureFill, string] => [
  'job',
  `M${x} ${y}h${size}v${size}h-${size}z`,
];
const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 -${r * 2} 0`;

/** The six boxes, each one with the color of whoever does it. */
const SIX: Picture = (['worker', 'main', 'sand', 'job', 'worker', 'main'] as const).map(
  (who, i) => [who, `M${2.5 + (i % 3) * 9.7} ${6 + Math.floor(i / 3) * 10.8}h7.6v8.6h-7.6z`],
);

export const PICTURES: Readonly<Record<string, Picture>> = {
  [MINUTE_ID]: [
    ['paper', 'M7 3H25Q28 3 28 6V26Q28 29 25 29H7Q4 29 4 26V6Q4 3 7 3Z'],
    [
      'main',
      'M16 24.5C8.6 18.9 7.300 15 9.500 12C11.200 9.800 14.700 10.200 16 13.300C17.300 10.200 20.800 9.800 22.500 12C24.700 15 23.400 18.900 16 24.500Z',
    ],
  ],
  [INTRO_ID]: [
    ['main', 'M5.5 29C2.5 19 5 11 12 9.5C15 8.8 18 8.8 21 9.5C28 11 30.5 19 27.5 29Z'],
    ['gold', 'M10.5 9.5L9.5 3L13.7 5.7L16.5 1.8L19.3 5.7L23.5 3L22.5 9.5Z'],
    ['line', 'M12.5 17v.6M20.5 17v.6M13.5 22.5Q16.5 25.5 19.5 22.5'],
  ],
  [PROLOGUE_ID]: [
    ['mint', circle(6.5, 17, 4.2)],
    ['gold', circle(16, 7, 4.2)],
    ['sand', circle(25.5, 17, 4.2)],
    ['line', 'M3 26.5Q6.5 30 10 26.5M22 26.5Q25.5 30 29 26.5'],
  ],
  '01-setinterval-counter': [
    ['paper', circle(16, 17, 11.5)],
    ['line', 'M16 10.5V17L20.5 20M13 3h6M16 3v2.5'],
  ],
  '02-main-thread': [
    ['main', 'M5.5 10.5h6v12h-6z'],
    ['paper', 'M13 10.5h6v12h-6z'],
    ['paper', 'M20.5 10.5h6v12h-6z'],
    ['sand', 'M2.5 20.5h27l-2 7h-23z'],
  ],
  '16-compositor-vs-main': [
    ['line', 'M16 17V29M10.5 29.2h11'],
    ['mint', 'M16 14C11.5 10.5 11.5 4 16 2.5C20.5 4 20.5 10.5 16 14Z'],
    ['mint', 'M16 14C21 11.8 26.7 14.9 26 19.5C22.5 22.5 16.8 19.8 16 14Z'],
    ['mint', 'M16 14C15.2 19.8 9.5 22.5 6 19.5C5.3 14.9 11 11.8 16 14Z'],
  ],

  '03-basic-communication': [
    ['worker', 'M3.5 8h25v17h-25z'],
    ['line', 'M3.5 8.5L16 18.5L28.5 8.5'],
  ],
  '04-offloading-computation': [box(3, 11, 15), ['line', 'M21 18.5h8M25.5 14.5l4 4-4 4']],
  '05-error-handling': [
    ['worker', 'M6 29C3.5 19 6 10.5 16 9.5C26 10.5 28.5 19 26 29Z'],
    ['mint', 'M6.5 12C7 5.5 11.5 3 16 3C20.5 3 25 5.5 25.5 12Z'],
    ['line', 'M10 16.5l3.5 3.5M13.5 16.5L10 20M18.5 16.5L22 20M22 16.5L18.5 20'],
    ['line', 'M13 25.5Q16 22.8 19 25.5'],
  ],
  '06-lifecycle-termination': [
    ['line', 'M10.5 11.5L28.5 24.5M10.5 20.5L28.5 7.5'],
    ['worker', circle(7.5, 9, 4.2)],
    ['worker', circle(7.5, 23, 4.2)],
  ],

  '07-transferable-objects': [
    ['worker', 'M12.5 3.5h15v18h-15z'],
    ['main', 'M5 9.5h15v19h-15z'],
    ['line', 'M8.5 15.5h8M8.5 20h8'],
  ],
  '15-clone-cost': [box(9, 3, 14), ['line', 'M2.5 19.5Q16 27.5 29.5 19.5M4 20.5V29M28 20.5V29']],
  '10-worker-pool': [box(11.5, 3.5, 9), box(3, 18.5, 9), box(20, 18.5, 9)],
  '09-worker-limits': [
    [
      'worker',
      'M12.5 29C8 25.5 5 20.5 4.8 18C4.9 16 7.4 15.7 9.5 19V8C9.5 5.5 13 5.5 13 8V5.2C13 2.7 16.5 2.7 16.5 5.2V6.8C16.5 4.5 20 4.5 20 6.8V10C20 7.9 23.5 7.9 23.5 10.2V20C23.5 25 21.8 27.5 20.5 29Z',
    ],
  ],
  '11-backpressure-scheduling': [
    ['paper', 'M4 23L16 29.5L28 23L16 16.5Z'],
    ['paper', 'M4 16.5L16 23L28 16.5L16 10Z'],
    ['gold', 'M4 9.5L16 16L28 9.5L16 3Z'],
  ],
  '14-offscreen-canvas': [
    ['sand', 'M28.5 3.5L17.5 18.5L13.5 15.5L25.5 2.5Z'],
    ['worker', 'M13.5 15.5C8.5 15.5 8.5 21.5 3.5 25.5C9.5 29.5 17 27.5 17.5 18.5Z'],
  ],

  '08-shared-worker': [
    ['paper', 'M3 4h17v13H3z'],
    ['worker', 'M12 14.5h17v13H12z'],
    ['line', 'M3 8h17M12 18.5h17'],
  ],
  '12-shared-array-buffer': [
    ['main', 'M3.5 6H17L13.5 11L18.5 16L13.5 21L17 26H3.5Z'],
    ['worker', 'M17 6H28.5V26H17L13.5 21L18.5 16L13.5 11Z'],
  ],
  '13-graceful-degradation': [
    ['worker', 'M7 3.5h18v25.5H7z'],
    ['line', 'M12.8 12.5C12.8 8.5 19.2 8.5 19.2 12.5C19.2 15 16 15 16 18.2M16 22.8v.4'],
  ],
  [SIX_ID]: SIX,

  // His box, with more in it than what it can hold.
  [ONE_MORE_ID]: [
    ['mint', circle(9.5, 11, 3.6)],
    ['worker', 'M13.5 4.5h6.5v6.5h-6.5z'],
    ['main', circle(23.5, 11, 3.2)],
    ['job', 'M4 14h24v14.5h-24z'],
    ['gold', 'M4 17.5h24v3.200h-24z'],
  ],
  // The strips, and one of them is his.
  [BUILD_ID]: [
    ['paper', 'M3 4h20v6.500h-20z'],
    ['worker', 'M8.500 12.700h20.500v6.500h-20.500z'],
    ['paper', 'M4.500 21.400h20v6.500h-20z'],
  ],
};
