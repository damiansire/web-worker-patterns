import { formatNumber } from './format-number';

/** A time the way the lessons say it: "1,8 s", and in ms only when it is less than a tenth. */
export function formatTime(ms: number): string {
  if (ms >= 100) return `${formatNumber(ms / 1000, 1)} s`;
  const decimals = ms < 0.1 ? 2 : ms < 10 ? 1 : 0;
  return `${formatNumber(ms, decimals)} ms`;
}
