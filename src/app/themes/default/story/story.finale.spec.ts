import { farewell, howMany, seconds } from './story.finale';

const words = (text: string) => text.split(/\s+/).length; // \s takes the hard space, too

describe('what is said at the end', () => {
  it('says the numbers of whoever played, and that it was the last one if it was', () => {
    const tally = { touches: 63, freezes: 7, frozenMs: 14_200 };
    expect(farewell(tally, true)).toBe('¡Llegaste al final! Me tocaste 63 veces y me trabaste 7.');
    expect(farewell(tally, false)).toBe('Me tocaste 63 veces y me trabaste 7.');
    expect(farewell({ touches: 1, freezes: 1, frozenMs: 1240 }, false)).toBe(
      'Me tocaste 1 vez y me trabaste 1.',
    );
  });

  it('says only what it knows', () => {
    const none = { touches: 0, freezes: 0, frozenMs: 0 };
    expect(farewell({ ...none, freezes: 2, frozenMs: 5000 }, false)).toBe('Me trabaste 2 veces.');
    expect(farewell({ ...none, touches: 12 }, false)).toBe('Me tocaste 12 veces.');
    expect(farewell(none, true)).toBe('¡Llegaste al final!');
    expect(farewell(none, false)).toBeNull();
  });

  it('fits in a bubble', () => {
    const line = farewell({ touches: 1234, freezes: 100, frozenMs: 230_000 }, true)!;
    expect(words(line)).toBeLessThanOrEqual(12);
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
