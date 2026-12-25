import { howMany, mainRemembers, seconds } from './story.finale';

const words = (text: string) => text.split(/\s+/).length; // \s takes the hard space, too

describe('what is said at the end', () => {
  it('says the numbers of whoever played', () => {
    expect(mainRemembers({ touches: 63, freezes: 7, frozenMs: 14_200 })).toBe(
      'Me tocaste 63 veces y me trabaste 7. En\xa0total, 14 segundos.',
    );
    expect(mainRemembers({ touches: 1, freezes: 1, frozenMs: 1240 })).toBe(
      'Me tocaste 1 vez y me trabaste 1. En\xa0total, 1,2 segundos.',
    );
  });

  it('says only what it knows', () => {
    expect(mainRemembers({ touches: 0, freezes: 2, frozenMs: 5000 })).toBe(
      'Me trabaste 2 veces. En\xa0total, 5 segundos.',
    );
    expect(mainRemembers({ touches: 12, freezes: 0, frozenMs: 0 })).toBe('Me tocaste 12 veces.');
    // Whoever got the stars before the game counted them.
    expect(mainRemembers({ touches: 0, freezes: 0, frozenMs: 0 })).toBe('¡Las juntaste todas!');
  });

  it('fits in a bubble', () => {
    expect(
      words(mainRemembers({ touches: 1234, freezes: 100, frozenMs: 230_000 })),
    ).toBeLessThanOrEqual(12);
  });

  it('writes the times with a comma, and without decimals when they are long', () => {
    expect(seconds(700)).toBe('0,7 segundos');
    expect(seconds(1000)).toBe('1 segundo');
    expect(seconds(9960)).toBe('10 segundos');
    expect(seconds(14_600)).toBe('15 segundos');
  });

  it('says how many things main copied', () => {
    expect(howMany(3_000_000)).toBe('3 millones');
    expect(howMany(1_000_000)).toBe('1 millón');
    expect(howMany(1_225_000)).toBe('1,2 millones');
    expect(howMany(850_000)).toBe('850 mil');
  });
});
