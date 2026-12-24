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

  it('nobody has to know a lesson by its old number: they go by their titles', () => {
    const numbered = /ejemplo \d|\(\d\d\)/;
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
