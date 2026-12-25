import type { Round } from '../story.taps';
import { whoActs } from './level.light';
import { LAMPS } from './level.play';

const round = (worker?: number): Round => ({
  start: 0,
  jobs: [],
  taps: [],
  ticks: worker === undefined ? undefined : { main: [], worker: Array(worker).fill(0) },
});

describe('la luz de la sala', () => {
  it('va a quien habla, y con main ocupado es suya', () => {
    expect(whoActs({ who: 'main', text: 'Volví.' })).toBe('main');
    expect(whoActs({ who: 'worker', text: 'Listo.' })).toBe('worker');
    expect(whoActs({ who: 'compositor', text: 'Yo.' })).toBe('compositor');
    expect(whoActs({ who: 'note', text: 'Main está ocupado.' })).toBe('main');
    expect(whoActs(null)).toBe('main');
  });

  it('alumbra también al worker mientras su reloj sigue, aunque main esté ocupado', () => {
    const note = { who: 'note', text: 'Main está ocupado. ¿Qué luces siguen?' } as const;
    expect(whoActs(note, round(0))).toBe('both');
    expect(whoActs(note, round(LAMPS - 1))).toBe('both');
    expect(whoActs(note, round(LAMPS))).toBe('main');
    expect(whoActs(note, round())).toBe('main');
  });
});
