import { readFileSync } from 'node:fs';
import { ANGULAR_CODE } from './angular-code';
import { ExampleContent } from './example-content.model';
import { EXAMPLES } from './examples.registry';

const { examples: texts } = JSON.parse(readFileSync('public/i18n/es.json', 'utf8')) as {
  examples: Record<string, ExampleContent>;
};
/** The lessons are the examples with an Angular version: the rest are played in a scene. */
const LESSONS = EXAMPLES.filter((example) => ANGULAR_CODE[example.id]);

describe('lesson texts', () => {
  it('there are lessons to check', () => {
    expect(LESSONS).toHaveLength(13);
  });

  it('every lesson has a mission, says what it is about and explains its words', () => {
    for (const { id } of LESSONS) {
      const text = texts[id];
      expect(text.summary, id).toBeTruthy();
      expect(text.mission, id).toBeTruthy();
      expect(text.mission!.split(' ').length, id).toBeLessThanOrEqual(6);
      expect(text.terms?.length ?? 0, id).toBeGreaterThanOrEqual(3);
      expect(
        text.terms!.every((t) => t.term && t.meaning),
        id,
      ).toBe(true);
    }
  });

  it('its code fits in the panel of a laptop, and no comment is cut in two', () => {
    const COLUMNS = 52;
    const long = (code: string) =>
      code.split('\n').filter((line) => line.length > COLUMNS && !line.includes('new URL('));
    for (const { id, snippets } of LESSONS) {
      const angular = Object.values(ANGULAR_CODE[id]).flatMap((v) =>
        v === 'same' ? [] : [v.code],
      );
      expect(Object.values(snippets).flatMap(long), id).toEqual([]);
      expect(
        angular.flatMap(long).filter((line) => /\/[/*]/.test(line)),
        id,
      ).toEqual([]);
    }
  });

  it('nobody has to know a lesson by its old number: they go by their titles', () => {
    // In prose, "(07)"; postMessage(10) is just code.
    const numbered = /ejemplo \d|(?<!\w)\(\d\d\)/;
    for (const example of LESSONS) {
      const angular = Object.values(ANGULAR_CODE[example.id]).map((v) =>
        v === 'same' ? '' : v.code,
      );
      const shown = [
        JSON.stringify(texts[example.id]),
        ...Object.values(example.snippets),
        ...angular,
      ];
      expect(
        shown.filter((text) => numbered.test(text)),
        example.id,
      ).toEqual([]);
    }
  });
});
