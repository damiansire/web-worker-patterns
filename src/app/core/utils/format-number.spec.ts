import { formatNumber } from './format-number';

describe('formatNumber', () => {
  it('uses the dot for thousands and the comma for decimals', () => {
    expect(formatNumber(41538)).toBe('41.538');
    expect(formatNumber(457.94, 1)).toBe('457,9');
    expect(formatNumber(0.7, 1)).toBe('0,7');
  });

  it('drops the decimals nobody asked for', () => {
    expect(formatNumber(2466.4)).toBe('2466');
    expect(formatNumber(3, 1)).toBe('3');
  });
});
