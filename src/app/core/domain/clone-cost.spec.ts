import { buildBox, median, rulerFor } from './clone-cost';

const letters = (box: { text: string }[]) => box.reduce((sum, { text }) => sum + text.length, 0);

describe('clone cost', () => {
  it('the box weighs the same, whole or in pieces', () => {
    const whole = buildBox(1, 1);
    const cut = buildBox(1, 1024);
    expect(whole).toHaveLength(1);
    expect(cut).toHaveLength(1024);
    expect(letters(whole)).toBe(1024 * 1024);
    expect(letters(cut)).toBe(letters(whole));
  });

  it('the ruler is a round number where the time fits', () => {
    expect([1, 20, 21, 180, 2400].map(rulerFor)).toEqual([20, 20, 50, 200, 3000]);
  });

  it('the median does not hear about one bad try', () => {
    expect(median([4, 400, 6])).toBe(6);
  });
});
