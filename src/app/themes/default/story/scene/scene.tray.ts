import gsap from 'gsap';
import { seeded } from './scene.physics';
import { SceneSet } from './scene.sets';
import { svgEl } from './scene.svg';

/**
 * Main's tray: where the things that came while he was busy wait for him. Your touches wait
 * there as cards, all of them and in order. The ticks of a clock don't: there is room for one,
 * and the rest bounce off.
 */
export interface Tray {
  /** Puts the tray where the set says. */
  place(at: SceneSet['tray']): void;
  /** Shows it empty, or hides it. */
  show(on: boolean): void;
  /** `n` cards, numbered in the order they came. */
  fill(n: number): void;
  /** Main takes the first card. Resolves when he has it. */
  take(): Promise<void>;
  /** The `n`th one came while he looks at the tray: in, stamped and out. */
  pass(n: number): void;
  /** `due` ticks fall: one stays in the slot and the others bounce off. */
  ticks(due: number): Promise<void>;
}

/** Cards that fit; the last one says how many more there are. */
const MAX_CARDS = 6;
const CARD_STEP = 34;

export function createTray(
  g: SVGGElement,
  calm: boolean,
  /** Where main takes things from, in the scene. */
  hands: () => { x: number; y: number },
): Tray {
  const back = svgEl(g, 'rect', {
    class: 'jh-tray-back',
    x: -112,
    y: -50,
    width: 224,
    height: 50,
    rx: 8,
  });
  const inside = svgEl(g, 'g');
  svgEl(g, 'rect', {
    class: 'jh-tray-front',
    x: -118,
    y: -30,
    width: 236,
    height: 32,
    rx: 8,
  });
  const label = svgEl(g, 'text', {
    class: 'jh-tray-label',
    y: -6,
    'text-anchor': 'middle',
  });
  label.textContent = 'bandeja de main';
  gsap.set(g, { autoAlpha: 0 });

  let at: SceneSet['tray'] = { x: 0, y: 0, scale: 1 };
  let cards: SVGGElement[] = [];
  const clear = () => {
    gsap.killTweensOf(Array.from(inside.children));
    inside.replaceChildren();
    cards = [];
  };
  const dur = (s: number) => (calm ? 0.001 : s);

  const cardWith = (text: string) => {
    const card = svgEl(inside, 'g');
    svgEl(card, 'rect', { class: 'jh-card', x: -15, y: -44, width: 30, height: 44, rx: 5 });
    svgEl(card, 'text', {
      class: text.length > 2 ? 'jh-card-text is-long' : 'jh-card-text',
      y: -21,
      'text-anchor': 'middle',
    }).textContent = text;
    return card;
  };
  const clockFace = (parent: SVGGElement) => {
    const tick = svgEl(parent, 'g');
    svgEl(tick, 'circle', { class: 'jh-tick-face', r: 16 });
    svgEl(tick, 'path', { class: 'jh-tick-hands', d: 'M0 -10V0L7 5' });
    return tick;
  };

  return {
    place(next) {
      at = next;
      g.setAttribute('transform', `translate(${at.x} ${at.y}) scale(${at.scale})`);
    },
    show(on) {
      if (!on) clear();
      back.classList.toggle('is-slot', false);
      gsap.to(g, { autoAlpha: on ? 1 : 0, duration: dur(0.2), overwrite: 'auto' });
    },
    fill(n) {
      clear();
      const shown = Math.min(n, MAX_CARDS);
      cards = Array.from({ length: shown }, (_, i) => {
        const last = i === shown - 1 && n > shown;
        const card = cardWith(last ? `+${n - shown + 1}` : String(i + 1));
        const x = (i - (shown - 1) / 2) * CARD_STEP;
        gsap.fromTo(
          card,
          { x, y: calm ? -22 : -90, opacity: 0 },
          { y: -22, opacity: 1, duration: dur(0.24), delay: dur(i * 0.08), ease: 'back.out(1.6)' },
        );
        return card;
      });
    },
    take: () =>
      new Promise((done) => {
        const card = cards.shift();
        if (!card) return done();
        const to = hands();
        gsap
          .timeline({
            onComplete: () => {
              card.remove();
              done();
            },
          })
          .to(card, { x: (to.x - at.x) / at.scale, duration: dur(0.34), ease: 'power1.inOut' })
          // Low until it is close to him: over the tray there may be a window.
          .to(card, { y: -66, duration: dur(0.16), ease: 'power2.out' }, 0)
          .to(
            card,
            { y: (to.y - at.y) / at.scale, scale: 0.7, duration: dur(0.18), ease: 'power1.in' },
            dur(0.16),
          )
          .to(card, { opacity: 0, duration: dur(0.08) });
        // The ones behind move up.
        cards.forEach((c, i) =>
          gsap.to(c, {
            x: (i - (cards.length - 1) / 2) * CARD_STEP,
            duration: dur(0.2),
            delay: dur(0.1),
          }),
        );
      }),
    pass(n) {
      const card = cardWith(String(n));
      const stamp = svgEl(card, 'g', { class: 'jh-stamp' });
      svgEl(stamp, 'circle', { r: 10 });
      svgEl(stamp, 'path', { d: 'M-4.6 0L-1.2 3.8L5 -3.8' });
      // One next to the other: they come faster than they go.
      const x = (((n - 1) % MAX_CARDS) - (MAX_CARDS - 1) / 2) * CARD_STEP;
      gsap.set(stamp, { x: 13, y: -45, scale: 0, transformOrigin: '50% 50%' });
      gsap
        .timeline({ onComplete: () => card.remove() })
        .fromTo(
          card,
          { x, y: calm ? -22 : -70, opacity: 0 },
          { y: -22, opacity: 1, duration: dur(0.12), ease: 'power2.in' },
        )
        .to(stamp, { scale: 1, duration: dur(0.12), ease: 'back.out(3)' })
        .to(
          card,
          { y: calm ? -22 : -80, opacity: 0, duration: dur(0.22), ease: 'power1.in' },
          '+=0.4',
        );
    },
    ticks: (due) =>
      new Promise((done) => {
        clear();
        const tl = gsap.timeline({ onComplete: done });
        for (let i = 0; i < due; i++) {
          const tick = clockFace(inside);
          const at0 = dur(i * 0.3);
          if (!i) {
            tl.fromTo(
              tick,
              { x: 0, y: calm ? -40 : -230, opacity: 0 },
              { y: -40, opacity: 1, duration: dur(0.4), ease: 'bounce.out' },
              at0,
            );
            continue;
          }
          // Slot taken: it hits the one inside, jumps to a side and rolls away.
          const side = i % 2 ? 1 : -1;
          const reach = side * (150 + seeded(i) * 60);
          tl.fromTo(
            tick,
            { x: 0, y: calm ? -40 : -230, opacity: calm ? 0 : 1 },
            { y: -72, duration: dur(0.28), ease: 'power2.in' },
            at0,
          )
            .to(tick, { x: reach, duration: dur(0.62), ease: 'power1.out' }, at0 + dur(0.28))
            .to(tick, { y: -128, duration: dur(0.2), ease: 'power2.out' }, at0 + dur(0.28))
            .to(tick, { y: -10, duration: dur(0.42), ease: 'bounce.out' }, at0 + dur(0.48))
            .to(tick, { opacity: 0, duration: dur(0.3) }, at0 + dur(1));
        }
      }),
  };
}
