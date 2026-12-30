import { SCENE_SVG } from './scene.art';
import { boxSize } from './scene.box';
import { HAND_X } from './scene.physics';
import { Actor, armPath, BUILD, CARRY_X, carrying, carryY, POINT, Pose, REST } from './scene.poses';

const ACTORS: readonly Actor[] = ['main', 'worker'];

/** Where his hands are, from his feet. */
const handsOf = (who: Actor, pose: Pose) =>
  pose.arms.map(([, , , , x, y], i) => ({
    x: BUILD[who].shoulders[i] + x,
    y: BUILD[who].shoulderY + y,
  }));

describe('las poses', () => {
  it('en reposo, las manos de main están donde caen sus pelotas', () => {
    const [left, right] = handsOf('main', REST.main);
    expect(Math.abs(left.x + HAND_X)).toBeLessThan(5);
    expect(Math.abs(right.x - HAND_X)).toBeLessThan(5);
    expect(left.y).toBe(right.y);
  });

  it('en reposo son los brazos que trae el dibujo', () => {
    for (const who of ACTORS) {
      const svg = new DOMParser().parseFromString(SCENE_SVG.trim(), 'image/svg+xml');
      (['l', 'r'] as const).forEach((side, i) => {
        const shoulder = svg.querySelector(`.jh-${who}-arm-${side}`)!.parentElement!;
        const { shoulders, shoulderY } = BUILD[who];
        expect(shoulder.getAttribute('transform')).toBe(`translate(${shoulders[i]} ${shoulderY})`);
        const [x1, y1, x2, y2] = REST[who].arms[i];
        for (const line of shoulder.querySelectorAll('path'))
          expect(line.getAttribute('d')).toContain(`M0 0C${x1} ${y1} ${x2} ${y2} `);
      });
    }
  });

  it('la caja se lleva agarrada de las dos puntas, sea grande o chica', () => {
    const boxes = [{ words: [] }, { words: ['hasta', '10'], small: true }];
    for (const who of ACTORS)
      for (const box of boxes) {
        const { w } = boxSize(box);
        const [left, right] = handsOf(who, carrying(who, w));
        expect(left.x).toBeCloseTo(CARRY_X - w / 2);
        expect(right.x).toBeCloseTo(CARRY_X + w / 2);
        // By its foot: neither in the air, nor over what it says.
        const foot = carryY(who, 1);
        expect(left.y).toBeGreaterThan(foot - 12);
        expect(left.y).toBeLessThan(foot + 12);
      }
  });

  it('señala con el brazo arriba, al lado de la corona y sin estirarse de más', () => {
    const [, hand] = handsOf('main', POINT);
    const { shoulders, shoulderY, reach } = BUILD.main;
    expect(Math.hypot(hand.x - shoulders[1], hand.y - shoulderY)).toBeLessThan(reach);
    // Over his head, that is where he isn't so wide, and past his crown: it can be told apart.
    expect(hand.y).toBeLessThan(-198);
    expect(hand.x).toBeGreaterThan(80);
    // And all of it short of the window of the page, that on a phone lying down starts at 126.
    expect(hand.x).toBeLessThan(100);
  });

  it('con el peso baja', () => {
    for (const who of ACTORS) expect(carryY(who, 1)).toBeGreaterThan(carryY(who, 0));
  });

  it('cualquier brazo se puede convertir en otro: tiene los mismos números', () => {
    const shape = (d: string) => d.replace(/-?[\d.]+/g, '#');
    expect(shape(armPath(carrying('main', 148).arms[0]))).toBe(shape(armPath(REST.main.arms[1])));
  });
});
