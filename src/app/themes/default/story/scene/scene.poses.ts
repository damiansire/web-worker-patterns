/**
 * What main and the worker do with their bodies. A pose has to be understood by its outline, also
 * on a phone: that is why there are few, each one is for one thing, and he is only in one at a
 * time. Pure data: `scene.body.ts` puts them on.
 */
export type Actor = 'main' | 'worker';

/** An arm, from its shoulder: the two points it bends by, and where its hand ends. */
export type Arm = readonly [x1: number, y1: number, x2: number, y2: number, x: number, y: number];

export interface Pose {
  /** The one on our left and the one on our right. */
  arms: readonly [Arm, Arm];
  /** From 0 to 1: lower, with his knees out, under a weight. */
  squat?: number;
  /** In degrees, to our right. */
  lean?: number;
  /** From 0 to 1: his face closer to you. */
  near?: number;
}

/** Where each one's arms start, in units from his feet, and how high they get. */
export const BUILD: Readonly<
  Record<Actor, { shoulders: readonly [number, number]; shoulderY: number; reach: number }>
> = {
  main: { shoulders: [-80, 84], shoulderY: -96, reach: 142 },
  worker: { shoulders: [-54, 58], shoulderY: -72, reach: 106 },
};

const mirror = ([x1, y1, x2, y2, x, y]: Arm): Arm => [-x1, y1, -x2, y2, -x, y];

const MAIN_ARM: Arm = [16, 10, 22, 22, 13, 36];
const WORKER_ARM: Arm = [14, 10, 20, 28, 16, 48];

export const REST: Readonly<Record<Actor, Pose>> = {
  main: { arms: [mirror(MAIN_ARM), MAIN_ARM] },
  worker: { arms: [mirror(WORKER_ARM), WORKER_ARM] },
};

/** Main waits for you: he leans over, with a hand at his ear. */
export const LISTEN: Pose = {
  arms: [mirror(MAIN_ARM), [44, 12, 52, -28, 14, -50]],
  lean: 6,
  near: 1,
};
/** How main waits for you: with a hand at his ear, only closer, or reaching out for what you have. */
export type Waiting = 'ear' | 'close' | 'reach';
/** One arm in front of him, below his cheek: the hand that knocks on the glass. */
export const FIST: Arm = [-34, 26, -14, 46, 36, 16];

/** The worker hands the letter over. */
export const GIVE: Pose = {
  arms: [
    [-24, 18, -54, 18, -84, -8],
    [24, 4, 36, 14, 40, 34],
  ],
  lean: -9,
};
/** Main reaches out for it. Low: over his arm there may be the window of the page. */
export const TAKE: Pose = { arms: [mirror(MAIN_ARM), [30, 22, 52, 34, 56, 34]], lean: 4 };

export const WAITING: Readonly<Record<Waiting, Pose>> = {
  ear: LISTEN,
  close: { ...REST.main, lean: 3, near: 1 },
  reach: { ...TAKE, near: 1 },
};

/**
 * Main shows where something is, up there at our right: his arm up, next to his crown. Close to him:
 * on a phone lying down, the window of the page is right there.
 */
export const POINT: Pose = { arms: [mirror(MAIN_ARM), [28, -4, 34, -56, 8, -112]], lean: 3 };

/** The middle of what he carries on his head. */
export const CARRY_X = 4;

/** With something on his head, held by its two corners: `width` is from one to the other. */
export function carrying(who: Actor, width: number, squat = 1): Pose {
  const { shoulders, reach } = BUILD[who];
  const arm = (side: 0 | 1): Arm => {
    const out = side ? 1 : -1;
    const x = CARRY_X + (out * width) / 2 - shoulders[side];
    return [out * 42, -14, x / 2 + out * 40, -reach * 0.68, x, -reach];
  };
  return { arms: [arm(0), arm(1)], squat };
}

/** How high it rests: main's crown gives way under it, and the worker's hat goes down to his eyes. */
export const carryY = (who: Actor, squat: number): number =>
  who === 'main' ? -248 + 17 * squat : -186 + 14 * squat;

/** As a path. It always has the same numbers in the same order: one can turn into another. */
export const armPath = ([x1, y1, x2, y2, x, y]: Arm): string =>
  `M0 0C${x1} ${y1} ${x2} ${y2} ${x} ${y}`;
