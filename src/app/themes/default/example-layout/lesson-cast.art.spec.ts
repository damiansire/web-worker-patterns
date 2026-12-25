import { actorDrawing } from './lesson-cast.art';

const drawn = (actor: 'main' | 'worker') => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.innerHTML = actorDrawing(actor);
  return svg;
};

describe('actorDrawing: the characters of the levels, on the edge of a lesson', () => {
  it('main is the one of the levels: his body, his crown, his name, and legs that hang', () => {
    const main = drawn('main');
    expect(main.querySelector('.jh-main-skin')).not.toBeNull();
    expect(main.querySelector('.jh-crown')).not.toBeNull();
    expect(main.querySelector('.jh-badge-text')!.textContent).toBe('main');
    expect(main.querySelectorAll('.e-legs .jh-main-dark')).toHaveLength(2);
    // The feet he stands on in the levels are gone: only the ones that hang are left.
    expect(main.querySelectorAll('ellipse.jh-main-dark')).toHaveLength(2);
  });

  it('what the scene turns on by code (the frost, the stars) does not come along', () => {
    expect(drawn('main').querySelector('.jh-frost, .jh-stars')).toBeNull();
  });

  // The poses are CSS on these classes: if one goes missing, a pose stops working in silence.
  it.each(['main', 'worker'] as const)('%s has every piece the poses move', (actor) => {
    const svg = drawn(actor);
    for (const cls of [
      `jh-${actor}-arm-l`,
      `jh-${actor}-arm-r`,
      `jh-${actor}-head`,
      'jh-mouth',
      'jh-pupil',
      'jh-eye-lid',
      'jh-brow-l',
      'jh-brow-r',
      'e-mouth-open',
      'e-box',
    ]) {
      expect(svg.querySelector('.' + cls), cls).not.toBeNull();
    }
  });

  it('a worker can be a painter: the brush is in its hand and moves with it', () => {
    expect(drawn('worker').querySelector('.jh-worker-arm-l .e-brush')).not.toBeNull();
  });

  it('a worker can cross its arms, sweat, and have a box of cardboard in its hands', () => {
    for (const cls of ['e-crossed', 'e-sweat', 'e-box .e-carton', 'e-box .e-box-job']) {
      expect(drawn('worker').querySelector('.' + cls), cls).not.toBeNull();
    }
  });

  it('a worker can look hurt', () => {
    expect(drawn('worker').querySelector('.jh-worker-head .e-ouch')).not.toBeNull();
  });

  it('the box is in front of the body and between the arms', () => {
    const order = [...drawn('worker').children].map((el) =>
      el.matches('.e-box')
        ? 'box'
        : (el.querySelector('[class*="arm-"]')?.classList[0] ?? el.classList[0]),
    );
    expect(order.indexOf('box')).toBeGreaterThan(order.indexOf('jh-worker-body'));
    expect(order.indexOf('box')).toBeLessThan(order.indexOf('jh-worker-arm-l'));
  });
});
