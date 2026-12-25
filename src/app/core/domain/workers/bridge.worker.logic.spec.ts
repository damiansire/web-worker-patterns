import { WAY } from '../bridge';
import { Doing, Walker } from './bridge.worker.logic';

const [LEFT, FIRST_TURN, , RIGHT] = WAY;

describe('the walker of lesson 14', () => {
  let walker: Walker;
  beforeEach(() => (walker = new Walker(WAY)));
  const go = (toward = FIRST_TURN, trip = 0) => walker.hear({ toward, goal: RIGHT, trip });
  /** Everything he does until he stands again. */
  const does = (): Doing[] => {
    const seen: Doing[] = [walker.doing];
    for (let ms = 0; ms < 9000 && walker.doing !== 'stand'; ms += 16) {
      walker.tick(16);
      if (seen.at(-1) !== walker.doing) seen.push(walker.doing);
    }
    return seen;
  };

  it('nobody told him anything: he stays', () => {
    walker.tick(5000);
    expect(walker).toMatchObject({ doing: 'stand', at: LEFT });
  });

  it('told once, he goes on where the bridge turned, and falls', () => {
    go();
    expect(does()).toEqual(['walk', 'air', 'fall', 'swim', 'hop', 'stand']);
    expect(walker).toMatchObject({ at: LEFT, fell: true, trip: 1 });
  });

  it('a very slow frame does not make him jump over anything', () => {
    go();
    walker.tick(1000);
    expect(walker.doing).toBe('air');
    walker = new Walker(WAY);
    walker.hasMap = true;
    go();
    walker.tick(5000);
    expect(walker).toMatchObject({ doing: 'stand', at: RIGHT, turns: 2 });
  });

  it('what was said for another trip does not count', () => {
    go();
    does();
    go(FIRST_TURN, 0);
    expect(walker.doing).toBe('stand');
    go(FIRST_TURN, 1);
    expect(walker.doing).toBe('walk');
  });

  it('told to stay, he stays where he is', () => {
    go();
    walker.tick(300);
    walker.hear({ toward: null, goal: RIGHT, trip: 0 });
    const { at } = walker;
    walker.tick(500);
    expect(walker).toMatchObject({ doing: 'stand', at });
  });
});
