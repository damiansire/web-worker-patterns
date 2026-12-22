/** A number the way it reads in Spanish: 41538 is "41.538" and 0.72 is "0,7" (one decimal). */
export function formatNumber(value: number, maxDecimals = 0): string {
  return value.toLocaleString('es', { maximumFractionDigits: maxDecimals });
}
