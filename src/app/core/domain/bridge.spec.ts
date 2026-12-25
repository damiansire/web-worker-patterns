import { furtherOn, hasFloor, nearest, nextStop, pointAt, WAY, wayLength } from './bridge';

const [LEFT, FIRST_TURN, SECOND_TURN, RIGHT] = WAY;

describe('the bridge of lesson 14', () => {
  it('its next stop is the next turn, and after the last one, the goal', () => {
    expect(nextStop(WAY, LEFT, RIGHT)).toBe(FIRST_TURN);
    expect(nextStop(WAY, { x: 100, y: 214 }, RIGHT)).toBe(FIRST_TURN);
    expect(nextStop(WAY, FIRST_TURN, RIGHT)).toBe(SECOND_TURN);
    expect(nextStop(WAY, SECOND_TURN, RIGHT)).toBe(RIGHT);
  });

  it('it works the other way round too', () => {
    expect(nextStop(WAY, RIGHT, LEFT)).toBe(SECOND_TURN);
    expect(nextStop(WAY, SECOND_TURN, LEFT)).toBe(FIRST_TURN);
    expect(nextStop(WAY, FIRST_TURN, LEFT)).toBe(LEFT);
  });

  it('a goal before the turn is the next stop itself', () => {
    const goal = { x: 180, y: 214 };
    expect(nextStop(WAY, LEFT, goal)).toBe(goal);
    expect(nextStop(WAY, { x: 240, y: 214 }, goal)).toBe(goal);
  });

  it('whoever went a little past the turn is still told the next one', () => {
    expect(nextStop(WAY, { x: 268, y: 214 }, RIGHT)).toBe(SECOND_TURN);
  });

  it('there is a floor on the whole way, and none after going straight on in a turn', () => {
    for (let along = 0; along <= wayLength(WAY); along += 5) {
      expect(hasFloor(WAY, pointAt(WAY, along))).toBe(true);
    }
    expect(hasFloor(WAY, { x: 250 + 40, y: 214 })).toBe(false);
    expect(hasFloor(WAY, { x: 250, y: 112 - 40 })).toBe(false);
  });

  it('further on is around the turns, and never past the ends', () => {
    expect(furtherOn(WAY, LEFT, 60)).toEqual({ x: 122, y: 214 });
    expect(furtherOn(WAY, { x: 240, y: 214 }, 60)).toEqual({ x: 250, y: 164 });
    expect(furtherOn(WAY, RIGHT, -60)).toEqual({ x: 438, y: 112 });
    expect(furtherOn(WAY, SECOND_TURN, Infinity)).toEqual(RIGHT);
    expect(furtherOn(WAY, SECOND_TURN, -Infinity)).toEqual(LEFT);
  });

  it('a finger outside the bridge means the closest part of it', () => {
    expect(nearest(WAY, { x: 150, y: 20 }).point).toEqual({ x: 250, y: 112 });
    expect(nearest(WAY, { x: 150, y: 290 })).toMatchObject({ point: { x: 150, y: 214 }, off: 76 });
  });
});
