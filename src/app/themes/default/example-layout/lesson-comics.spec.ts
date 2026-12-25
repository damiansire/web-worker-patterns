import { EXAMPLES } from '../../../core/domain/examples/examples.registry';
import { findLevel } from '../story/story.levels';
import { beginningOf, COMICS } from './lesson-comics';

const words = (text: string) => text.match(/[\p{L}\d]+/gu) ?? [];

describe('the comic of each lesson', () => {
  const lessons = EXAMPLES.filter(({ id }) => findLevel(id)?.scene === null);

  it('has one for each lesson, and none for a level', () => {
    expect(Object.keys(COMICS).sort()).toEqual(lessons.map(({ id }) => id).sort());
  });

  it('shows lines that are in the code, as they are there', () => {
    for (const { id, snippets } of lessons) {
      const code = Object.values(snippets).join('\n').split('\n');
      const lost = COMICS[id]
        .map(({ line }) => beginningOf(line))
        .filter((start) => !code.some((written) => written.includes(start)));
      expect(lost, id).toEqual([]);
    }
  });

  it('is short: a few moments, one idea in each', () => {
    for (const [id, comic] of Object.entries(COMICS)) {
      expect(comic.length === 3 || comic.length === 4, id).toBe(true);
      for (const { says, line } of comic) {
        expect(words(says).length, says).toBeLessThanOrEqual(10);
        expect(says.endsWith('.'), says).toBe(true);
        expect(line.length, line).toBeLessThanOrEqual(38);
      }
    }
  });
});
