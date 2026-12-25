import gsap from 'gsap';
import { Point } from './scene.physics';
import { Actor, armPath, BUILD, Pose, REST } from './scene.poses';
import { svgEl } from './scene.svg';

/** The body of main or of the worker: it takes him from one pose to another. */
export interface Body {
  /** How much of the pose there is right now. The frame loop of the scene adds the springs to it. */
  readonly now: { squat: number; lean: number; near: number };
  /** Goes to a pose. */
  pose(to: Pose): void;
  /** He is on his way to a pose. */
  readonly moving: boolean;
  /** Gets to it right now. */
  finish(): void;
  /** Where one of his hands is right now, from his feet. */
  hand(side: 'l' | 'r'): Point;
}

const POSE_S = 0.24;

/** What he stands on: his feet, how far apart they go under a weight, and his knees then. */
const LEGS: Readonly<
  Record<
    Actor,
    { feet: number[]; apart: number; knees: number[]; y: number; rx: number; ry: number }
  >
> = {
  main: { feet: [-38, 44], apart: 29, knees: [-72, 80], y: -26, rx: 26, ry: 22 },
  worker: { feet: [-26, 30], apart: 20, knees: [-50, 54], y: -20, rx: 20, ry: 17 },
};

export function createBody(who: Actor, all: SVGGElement, calm: boolean): Body {
  const arms = (['l', 'r'] as const).map((side) => {
    const arm = all.querySelector(`.jh-${who}-arm-${side}`)!;
    return { lines: Array.from(arm.querySelectorAll('path')), hand: arm.querySelector('circle')! };
  });
  const { feet, apart, knees, y, rx, ry } = LEGS[who];
  const shoes = Array.from(all.querySelectorAll(`:scope > .jh-${who}-dark`));
  // In front of his body and behind his arms.
  const legs = svgEl(all, 'g');
  all.querySelector(`.jh-${who}-body`)!.after(legs);
  const caps = knees.map(() => svgEl(legs, 'ellipse', { class: `jh-${who}-skin`, rx, ry }));

  const now = { squat: 0, lean: 0, near: 0 };
  const stand = () => {
    const k = Math.max(0, now.squat);
    legs.setAttribute('visibility', k < 0.05 ? 'hidden' : 'inherit');
    [-1, 1].forEach((side, i) => {
      shoes[i].setAttribute('cx', (feet[i] + side * apart * k).toFixed(1));
      const x = knees[i] * (0.7 + 0.3 * k);
      caps[i].setAttribute(
        'transform',
        `translate(${x.toFixed(1)} ${y}) rotate(${side * 20}) scale(${(0.4 + 0.6 * k).toFixed(3)})`,
      );
    });
  };

  let going: gsap.core.Timeline | undefined;
  const pose = ({ arms: to, squat = 0, lean = 0, near = 0 }: Pose) => {
    going?.kill();
    going = gsap
      .timeline({ defaults: { duration: calm ? 0.001 : POSE_S, ease: 'back.out(1.6)' } })
      .to(now, { squat, lean, near, onUpdate: stand }, 0);
    arms.forEach(({ lines, hand }, i) => {
      going!
        .to(lines, { attr: { d: armPath(to[i]) } }, 0)
        .to(hand, { attr: { cx: to[i][4], cy: to[i][5] } }, 0);
    });
  };
  const finish = () => void going?.progress(1);

  pose(REST[who]);
  finish();
  return {
    now,
    pose,
    finish,
    get moving() {
      return !!going?.isActive();
    },
    hand(side) {
      const i = side === 'l' ? 0 : 1;
      const { shoulders, shoulderY } = BUILD[who];
      const hand = arms[i].hand;
      const hx = shoulders[i] + Number(hand.getAttribute('cx'));
      const hy = shoulderY + Number(hand.getAttribute('cy'));
      const a = (now.lean * Math.PI) / 180;
      return {
        x: hx * Math.cos(a) - hy * Math.sin(a),
        y: hx * Math.sin(a) + hy * Math.cos(a),
      };
    },
  };
}
