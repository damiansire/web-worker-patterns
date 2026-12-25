import { createBalls } from './scene.balls';
import { onTheSign, Point, SLOTS } from './scene.physics';
import { svgEl } from './scene.svg';

const STEP = 1 / 60;

/** His hands are the origin: a ball is where its `transform` says. */
function juggling({ calm = false, his = false } = {}) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const back = svgEl(svg, 'g');
  const front = svgEl(svg, 'g');
  const taken: number[] = [];
  let done = 0;
  const balls = createBalls({ front, back }, () => ({ x: 0, y: 0 }), {
    calm,
    his,
    onTake: (n) => taken.push(n),
    onHand: () => undefined,
    onDone: () => done++,
  });
  const look = (g: Element) => {
    const [x, y, size] = g
      .getAttribute('transform')!
      .match(/-?[\d.]+/g)!
      .map(Number);
    return { x, y, size, label: g.textContent };
  };
  const inFront = () => [...front.children].map(look);
  const all = () => new Map([...back.children, ...front.children].map((g) => [g, look(g)]));
  const run = (seconds: number, each: () => void = () => undefined) => {
    for (let t = 0; t < seconds; t += STEP) {
      balls.step(STEP);
      each();
    }
  };
  const left = () => front.childElementCount + back.childElementCount;
  return { balls, taken, inFront, all, run, left, done: () => done };
}

const ALL_OVER: Point[] = [];
for (let x = -120; x <= 120; x += 24) for (let y = -160; y <= 80; y += 24) ALL_OVER.push({ x, y });

const APART: Point[] = [
  { x: -60, y: -120 },
  { x: 0, y: -130 },
  { x: 60, y: -120 },
  { x: 30, y: 60 },
];

describe('las pelotas de main', () => {
  it('cada toque es una pelota, la ataja, la hace girar y termina: ninguna queda tirada', () => {
    const { balls, run, left, done } = juggling();
    APART.forEach((at) => {
      balls.toss(at);
      run(0.3);
    });
    expect(left()).toBe(4);
    run(6);
    expect(left()).toBe(0);
    expect(done()).toBe(4);
  });

  it('si le das más de las que puede, las que sobran llegan igual a su mano', () => {
    const { balls, run, left, done } = juggling({ his: true });
    for (let i = 0; i < 20; i++) {
      balls.toss(APART[i % 4]);
      run(0.08);
      expect(left()).toBeGreaterThanOrEqual(Math.min(i, SLOTS - 3) + 3);
    }
    run(6);
    expect(left()).toBe(3);
    expect(done()).toBe(20);
  });

  it('va de tu dedo a su mano, y de ahí a su vuelta, sin un solo salto', () => {
    const { balls, run, all } = juggling();
    let before = all();
    for (const at of ALL_OVER) {
      balls.toss(at);
      run(0.17, () => {
        const now = all();
        for (const [g, ball] of now) {
          const was = before.get(g);
          if (was) expect(Math.hypot(ball.x - was.x, ball.y - was.y)).toBeLessThan(20);
        }
        before = now;
      });
    }
  });

  it('ninguna pasa por adelante del cartel: ni al llegar, ni con muchas, ni cuando le cae la caja', () => {
    const { balls, run, inFront } = juggling({ his: true });
    const look = () => {
      for (const ball of inFront())
        if (ball.size) expect(onTheSign(ball), JSON.stringify(ball)).toBe(false);
    };
    for (const at of ALL_OVER) {
      balls.toss(at);
      run(0.11, look);
    }
    balls.hands(false);
    run(0.5, look);
    balls.hands(true);
    run(3, look);
  });

  it('las que esperaron se quedan donde las tocaste, y las levanta de a una y en orden', () => {
    const { balls, taken, run, inFront, done } = juggling();
    balls.fill(APART);
    run(1);
    expect(inFront().map((ball) => ball.label)).toEqual(['1', '2', '3', '4']);
    expect(inFront().map(({ x, y }) => ({ x, y }))).toEqual(APART);
    expect(taken).toEqual([]);
    balls.take();
    run(8);
    expect(taken).toEqual([0, 1, 2, 3]);
    expect(done()).toBe(4);
  });

  it('lo que tocás mientras esperan otras va después, y también termina', () => {
    const { balls, taken, run, left } = juggling();
    balls.fill(ALL_OVER.slice(0, SLOTS + 5));
    balls.toss({ x: 60, y: -90 });
    run(0.2);
    expect(taken).toEqual([0]);
    run(12);
    expect(taken).toEqual([...Array(SLOTS + 1).keys()]);
    expect(left()).toBe(0);
  });

  it('con las manos en otra cosa no ataja nada, y las suyas vuelven después', () => {
    const { balls, run, left, inFront } = juggling({ his: true });
    balls.hands(false);
    balls.toss({ x: 60, y: -90 });
    run(1);
    expect(left()).toBe(3);
    expect(balls.quiet()).toBe(true);
    balls.hands(true);
    run(2);
    expect(inFront().some((ball) => ball.size === 1)).toBe(true);
    balls.clear();
    expect(left()).toBe(3);
  });

  it('sin movimiento se ven quietas arriba de él, una al lado de la otra, y se van', () => {
    const { balls, run, inFront, left } = juggling({ calm: true });
    ALL_OVER.slice(0, 3).forEach((at) => balls.toss(at));
    run(STEP);
    const first = inFront();
    expect(new Set(first.map(({ x, y }) => `${x},${y}`)).size).toBe(3);
    run(1);
    expect(inFront()).toEqual(first);
    run(3);
    expect(left()).toBe(0);
  });
});
