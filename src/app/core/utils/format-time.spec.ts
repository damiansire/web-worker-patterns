import { formatTime } from './format-time';

describe('formatTime', () => {
  it.each([
    [1789, '1,8 s'],
    [2000, '2 s'],
    [100, '0,1 s'],
    [64.4, '64 ms'],
    [0.53, '0,5 ms'],
    [0.041, '0,04 ms'],
    [0, '0 ms'],
  ])('%d ms is "%s"', (ms, text) => expect(formatTime(ms)).toBe(text.replace(' ', '\xa0')));
});
