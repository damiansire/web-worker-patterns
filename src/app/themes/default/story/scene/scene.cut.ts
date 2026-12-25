import gsap from 'gsap';
import { svgEl } from './scene.svg';

/**
 * A box can be cut in pieces: the shape of the cut (pure, tested without a browser) and the
 * scissors that make it. What the pieces are for is up to the scene.
 */

/** A box cut into `n` by `n`. As in `drawBox`, its origin is the middle of its foot. */
export interface Grid {
  w: number;
  h: number;
  n: number;
}

/** Half of the border of a box is out of it: the pieces of its sides keep theirs. */
const EDGE = 6;

const n2 = (x: number) => String(+x.toFixed(2));

/**
 * The lines of the cut. They come from the right, with the scissors: `gone` is how much of the box
 * they went over, from 0 to 1.
 */
export function cutLines({ w, h, n }: Grid, gone = 1): string {
  if (gone <= 0) return '';
  const from = w / 2 - w * gone;
  const at = Array.from({ length: n - 1 }, (_, i) => (i + 1) / n);
  const across = at.map((k) => `M${n2(w / 2)} ${n2(-h * k)}H${n2(from)}`);
  const down = at
    .map((k) => w * (k - 0.5))
    .filter((x) => x >= from)
    .map((x) => `M${n2(x)} ${n2(-h)}V0`);
  return [...across, ...down].join('');
}

/**
 * Some of the pieces as one shape, to clip the box with: from the `from`th one to right before the
 * `to`th, counted from the top left, row by row.
 */
export function piecesShape({ w, h, n }: Grid, from: number, to: number): string {
  if (to <= from) return '';
  const x = (col: number) => n2((col / n - 0.5) * w + (col === 0 ? -EDGE : col === n ? EDGE : 0));
  const y = (row: number) => n2((row / n - 1) * h + (row === 0 ? -EDGE : row === n ? EDGE : 0));
  let shape = '';
  for (let row = Math.floor(from / n); row * n < to; row++) {
    const left = x(Math.max(0, from - row * n));
    const right = x(Math.min(n, to - row * n));
    shape += `M${left} ${y(row)}H${right}V${y(row + 1)}H${left}Z`;
  }
  return shape;
}

export interface Scissors {
  /** They wait with their tips at `x`, `y`, turned `tilt` degrees, opening and closing. */
  wait(x: number, y: number, tilt: number): void;
  /** From there to `x` at `y`, snipping. `cutting` is told where they are. Then they go. */
  pass(x: number, y: number, cutting: (x: number) => void): Promise<void>;
  /** They go for something they can't cut, at `x`, `y`: they bounce off, and go. */
  slip(x: number, y: number, clank: () => void): Promise<void>;
  away(): void;
}

const SIZE = 0.95;
/** From the screw to the tips. */
const REACH = 60 * SIZE;
/** In degrees, each half. */
const OPEN = 21;
const SHUT = 3;

/** A pair of scissors of paper and ink. They point to our left. */
export function createScissors(layer: SVGGElement, calm: boolean, onSnip: () => void): Scissors {
  const g = svgEl(layer, 'g', { class: 'jh-scissors' });
  const half = () => {
    const turns = svgEl(g, 'g');
    return { turns, side: svgEl(turns, 'g') };
  };
  const [under, over] = [half(), half()];
  under.side.setAttribute('transform', 'scale(1 -1)');
  for (const { side } of [under, over]) {
    for (const cls of ['jh-scissors-ink', 'jh-scissors-ring']) {
      svgEl(side, 'path', { class: cls, d: 'M6 2L20 9A15 12 24 1 1 47 21A15 12 24 1 1 20 9' });
    }
    svgEl(side, 'path', { class: 'jh-scissors-blade', d: 'M11 -6L-60 -1Q-46 9 -30 8L11 7Z' });
  }
  svgEl(g, 'circle', { class: 'jh-scissors-screw', r: 3.6 });
  gsap.set([g, under.turns, over.turns], { svgOrigin: '0 0' });
  gsap.set(g, { autoAlpha: 0, scale: SIZE });

  const turn = (deg: number, vars: gsap.TweenVars = {}) =>
    gsap
      .timeline()
      .to(over.turns, { rotation: deg, ...vars }, 0)
      .to(under.turns, { rotation: -deg, ...vars }, 0);
  let idle: gsap.core.Timeline | null = null;
  let going: gsap.core.Timeline | null = null;
  const stop = () => {
    idle?.kill();
    going?.kill();
    idle = going = null;
    gsap.killTweensOf([g, under.turns, over.turns]);
  };
  const away = () => {
    stop();
    gsap.set(g, { autoAlpha: 0 });
  };

  return {
    wait(x, y, tilt) {
      stop();
      turn(OPEN, { duration: 0 });
      const angle = (tilt * Math.PI) / 180;
      const at = {
        x: x + REACH * Math.cos(angle),
        y: y + REACH * Math.sin(angle),
        rotation: tilt,
      };
      if (calm) {
        gsap.set(g, { ...at, autoAlpha: 1 });
        return;
      }
      gsap.fromTo(
        g,
        { ...at, x: at.x + 40, autoAlpha: 0 },
        { ...at, autoAlpha: 1, duration: 0.3, ease: 'back.out(1.8)' },
      );
      idle = gsap
        .timeline({ repeat: -1, repeatDelay: 0.9, delay: 0.7 })
        .add(turn(SHUT, { duration: 0.13, yoyo: true, repeat: 3, ease: 'sine.inOut' }));
    },
    pass: (x, y, cutting) =>
      new Promise((done) => {
        stop();
        if (calm) {
          cutting(x);
          away();
          return done();
        }
        const SNIPS = 4;
        const each = 0.15;
        going = gsap
          .timeline({
            onComplete: () => {
              away();
              done();
            },
          })
          .set(g, { autoAlpha: 1 })
          .add(turn(OPEN, { duration: 0.14 }))
          .to(g, { y, rotation: 0, duration: 0.14 }, '<')
          .addLabel('cut')
          .to(
            g,
            {
              x,
              duration: SNIPS * each,
              ease: 'none',
              onUpdate: () => cutting(Number(gsap.getProperty(g, 'x'))),
            },
            'cut',
          );
        for (let i = 0; i < SNIPS; i++) {
          going
            .add(turn(SHUT, { duration: each / 2, ease: 'power1.in' }), `cut+=${i * each}`)
            .call(onSnip, [], `cut+=${(i + 0.5) * each}`)
            .add(turn(OPEN, { duration: each / 2 }), `cut+=${(i + 0.5) * each}`);
        }
        going.to(g, { x: x - 26, autoAlpha: 0, duration: 0.16 }, '>');
      }),
    slip: (x, y, clank) =>
      new Promise((done) => {
        stop();
        if (calm) {
          clank();
          away();
          return done();
        }
        going = gsap
          .timeline({
            onComplete: () => {
              away();
              done();
            },
          })
          .set(g, { autoAlpha: 1 })
          .add(turn(OPEN, { duration: 0.08 }))
          .to(g, { x: x + REACH * 0.8, y, rotation: 0, duration: 0.34, ease: 'power2.in' })
          // They can't close on it: two tries, and off they go.
          .add(turn(OPEN * 0.6, { duration: 0.07, yoyo: true, repeat: 3 }))
          .call(clank, [], '<')
          .to(g, {
            x: x + REACH + 74,
            y: y - 62,
            rotation: 38,
            duration: 0.3,
            ease: 'power2.out',
          })
          .to(g, { autoAlpha: 0, duration: 0.24 }, '-=0.08');
      }),
    away,
  };
}
