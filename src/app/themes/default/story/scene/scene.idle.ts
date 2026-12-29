import gsap from 'gsap';
import { MAIN_AT } from './scene.art';
import type { Point } from './scene.physics';
import { svgEl } from './scene.svg';

/**
 * What main does to pass the time while it is your turn: he looks at what is missing, whistles, or
 * throws his crown and gets it back on. With a box in his arms he can only hold on to it. It is one
 * thing at a time and far apart: the room has to be alive, not to hurry anybody. As soon as he has
 * something else to do, it is over.
 */
export interface Idle {
  /** It is still your turn, `dt` seconds later. */
  step(dt: number): void;
  /** He has something to do. */
  stop(): void;
  /** What the frame loop of the scene has to put on him. */
  readonly now: {
    /** His hands are not waiting for you: he needs them. */
    busy: boolean;
    /** Where he looks, if nothing moves. */
    looks: Point | null;
    /** In degrees. */
    sway: number;
    /** How high his crown is, and how much it turned. */
    crown: { up: number; turn: number };
  };
}

type Act = 'look' | 'whistle' | 'crown' | 'hold on';
/** One after the other, always in the same order. */
const FREE: readonly Act[] = ['look', 'whistle', 'crown'];
const LOADED: readonly Act[] = ['hold on'];
/** Seconds until the first one, and between one and the next. */
const FIRST_S = 3.6;
const REST_S = 3.2;

/** How high the crown goes; with a box over it, up to the box. */
const HIGH = 62;
const TO_THE_BOX = 34;
/** Beside his crown, on the side where there is only wall. */
const NOTES_AT = { x: 408, y: 304 };
const NOTES = [
  'M7 0a7 6 0 1 1-1-3V-32L17-22',
  'M7 0a7 6 0 1 1-1-3V-34L27-40V-9a7 6 0 1 1-1-3V-29L6-23',
];
const DROP = 'M0 -10C5 -3 7 0 7 4A7 7 0 0 1 -7 4C-7 0 -5 -3 0 -10Z';
/** Up and to a side: at nothing. */
const NOWHERE = { x: MAIN_AT.x - 300, y: 40 };

export function createIdle({
  face,
  fx,
  throws,
  missing,
  hangs,
  loaded,
  squash,
  bump,
  heave,
}: {
  face: { brows: Element[]; lids: Element[]; mouth: Element; mouthO: Element };
  /** Where what comes out of him is drawn, over everything. */
  fx: SVGGElement;
  /** There is room over his head to throw the crown. */
  throws: boolean;
  /** Where what he waits for is, if it is known. */
  missing: () => Point | null;
  /** There is a box right over him. */
  hangs: () => boolean;
  /** He has the box in his arms. */
  loaded: () => boolean;
  /** He gets lower for a moment, and comes back. */
  squash: (force: number) => void;
  /** The crown hit the box. */
  bump: () => void;
  /** He lifts the box a bit, or lets it come down again. */
  heave: (up: boolean) => void;
}): Idle {
  const now: Idle['now'] = { busy: false, looks: null, sway: 0, crown: { up: 0, turn: 0 } };
  let going: gsap.core.Timeline | null = null;
  let left = FIRST_S;
  let turn = 0;

  const { brows, lids, mouth, mouthO } = face;
  /** The mouth he always has. */
  const smile = (seconds: number) => {
    gsap.set(mouthO, { attr: { rx: 9 } });
    gsap.to(mouthO, { attr: { ry: 0.1 }, duration: seconds, overwrite: 'auto' });
    gsap.to(mouth, { opacity: 1, duration: seconds, overwrite: 'auto' });
  };

  const note = (n: number) => {
    const { x, y } = NOTES_AT;
    const path = svgEl(fx, 'path', { class: 'jh-note', d: NOTES[n % NOTES.length] });
    gsap
      .timeline({ onComplete: () => path.remove() })
      .fromTo(
        path,
        { x, y, rotation: -8 },
        { x: x - 26 - n * 7, y: y - 58, rotation: 10, duration: 1.5, ease: 'sine.out' },
        0,
      )
      .fromTo(path, { opacity: 0 }, { opacity: 1, duration: 0.25 }, 0)
      .to(path, { opacity: 0, duration: 0.5 }, 1);
  };
  const sweat = () => {
    const drop = svgEl(fx, 'path', { class: 'jh-drop', d: DROP });
    const from = { x: MAIN_AT.x + 74, y: 322 };
    gsap
      .timeline({ onComplete: () => drop.remove() })
      .fromTo(
        drop,
        { ...from, scale: 0.4, rotation: -30, transformOrigin: '50% 50%' },
        { x: from.x + 26, y: from.y - 16, scale: 1.5, duration: 0.24, ease: 'power2.out' },
      )
      .to(drop, { x: '+=16', duration: 0.42, ease: 'none' })
      .to(drop, { y: '+=70', rotation: 0, duration: 0.42, ease: 'power2.in' }, '<')
      .to(drop, { opacity: 0, duration: 0.12 }, '-=0.12');
  };

  const ACTS: Readonly<Record<Act, (tl: gsap.core.Timeline) => void>> = {
    look: (tl) => {
      now.looks = missing();
      tl.to(brows, { y: -6, duration: 0.18, ease: 'back.out(2)' }, 0.12).to(
        brows,
        { y: 0, duration: 0.25 },
        1.5,
      );
    },
    whistle: (tl) => {
      now.busy = true;
      now.looks = NOWHERE;
      tl.to(brows, { y: -4, duration: 0.25 }, 0)
        .to(mouth, { opacity: 0, duration: 0.08 }, 0.2)
        .set(mouthO, { attr: { rx: 5 } }, 0.2)
        .to(mouthO, { attr: { ry: 6 }, duration: 0.12 }, 0.2)
        .to(now, { sway: -3, duration: 0.4, ease: 'sine.inOut' }, 0.2)
        .to(now, { sway: 3, duration: 0.62, ease: 'sine.inOut', yoyo: true, repeat: 3 })
        .to(now, { sway: 0, duration: 0.4, ease: 'sine.inOut' });
      [0.4, 1.1, 1.8, 2.5].forEach((at, n) => tl.call(note, [n], at));
      tl.call(() => smile(0.15), [], 3.1).to(brows, { y: 0, duration: 0.2 }, 3.1);
    },
    crown: (tl) => {
      now.busy = true;
      now.looks = { x: MAIN_AT.x + 20, y: 0 };
      const { crown } = now;
      const low = hangs();
      // His hands go down first.
      tl.call(() => squash(2.8), [], 0.2)
        .to(brows, { y: -6, duration: 0.16 }, 0.2)
        .addLabel('up', 0.36);
      if (low) {
        tl.to(crown, { up: TO_THE_BOX, turn: -7, duration: 0.13, ease: 'power1.out' }, 'up')
          .call(bump)
          .to(crown, { up: 0, duration: 0.42, ease: 'bounce.out' })
          .to(crown, { turn: 0, duration: 0.42, ease: 'back.out(3)' }, '<')
          .call(() => squash(1.6), [], '<0.14');
      } else {
        tl.to(crown, { turn: 360, duration: 0.7, ease: 'none' }, 'up')
          .to(crown, { up: HIGH, duration: 0.35, ease: 'power2.out' }, 'up')
          .to(crown, { up: 0, duration: 0.35, ease: 'power2.in' }, 'up+=0.35')
          .call(() => squash(3))
          .set(crown, { turn: 0 });
      }
      tl.to(brows, { y: 0, duration: 0.2 }, '+=0.35');
    },
    'hold on': (tl) => {
      tl.call(heave, [true], 0)
        .to(lids, { scaleY: 0.3, duration: 0.07 }, 0)
        .call(sweat, [], 0.2)
        .call(heave, [false], 0.55)
        .to(lids, { scaleY: 1, duration: 0.1 }, 0.6);
    },
  };

  const stop = () => {
    left = FIRST_S;
    if (!going) return;
    going.kill();
    going = null;
    now.busy = false;
    now.looks = null;
    gsap.killTweensOf([now, now.crown]);
    gsap.to(now, { sway: 0, duration: 0.15 });
    // The short way round.
    const { crown } = now;
    const turn = crown.turn > 180 ? 360 : 0;
    gsap.to(crown, { up: 0, turn, duration: 0.12, onComplete: () => (crown.turn = 0) });
    gsap.to(brows, { y: 0, duration: 0.12, overwrite: 'auto' });
    gsap.to(lids, { scaleY: 1, duration: 0.08, overwrite: 'auto' });
    smile(0.1);
  };

  return {
    now,
    stop,
    step(dt) {
      if (going || (left -= dt) > 0) return;
      const free = throws ? FREE : FREE.filter((act) => act !== 'crown');
      const acts = loaded() ? LOADED : free;
      const act = acts[turn++ % acts.length];
      const tl = gsap.timeline({
        onComplete: () => {
          going = null;
          now.busy = false;
          now.looks = null;
          left = REST_S;
        },
      });
      going = tl;
      ACTS[act](tl);
    },
  };
}
