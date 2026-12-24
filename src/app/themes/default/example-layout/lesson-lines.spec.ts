import * as lines from './lesson-lines';

const words = (text: string) => text.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;

/** Every combination of a set of facts: `{a: [true, false], b: [1, 2]}` gives four. */
function every<T extends object>(facts: { [K in keyof T]: readonly T[K][] }): T[] {
  return Object.entries(facts).reduce<object[]>(
    (all, [key, values]) =>
      all.flatMap((one) => (values as unknown[]).map((value) => ({ ...one, [key]: value }))),
    [{}],
  ) as T[];
}
const either = [false, true] as const;

/** Everything that can be said, lesson by lesson. */
const SAID: Record<string, lines.Line[]> = {
  '03': every<Parameters<typeof lines.messageLine>[0]>({
    empty: either,
    failed: either,
    answered: either,
  }).map(lines.messageLine),
  '08': every<Parameters<typeof lines.sharedTabsLine>[0]>({
    drawn: either,
    others: [0, 1, 2],
    count: [0, 3],
    together: either,
  }).map(lines.sharedTabsLine),
};

describe('lesson lines', () => {
  it('each one is a single idea: twelve words at most', () => {
    for (const [lesson, said] of Object.entries(SAID)) {
      for (const { text } of said) {
        expect(words(text), `${lesson}: ${text}`).toBeGreaterThan(0);
        expect(words(text), `${lesson}: ${text}`).toBeLessThanOrEqual(12);
      }
    }
  });

  it('03: it asks for something to send, and the worker answers', () => {
    const quiet = { empty: false, failed: false, answered: false };
    expect(lines.messageLine(quiet).who).toBe('main');
    expect(lines.messageLine({ ...quiet, answered: true }).who).toBe('worker');
    expect(lines.messageLine({ ...quiet, answered: true, empty: true }).text).toContain('Escribí');
  });
});
