import hljs from 'highlight.js/lib/core';
import typescript from 'highlight.js/lib/languages/typescript';
import { ANGULAR_CODE } from '../../../core/domain/examples/angular-code';
import { EXAMPLES } from '../../../core/domain/examples/examples.registry';
import { codeLines, lineWith } from './code-lines';

const plain = (source: string) => codeLines(source, source);
const comment = (text: string) => `<span class="hljs-comment">${text}</span>`;
const colored = (source: string) =>
  codeLines(
    source,
    source.replace(/\/\/.*/g, (text) => comment(text)),
  );

describe('codeLines: a line that does not fit goes on further in', () => {
  it('there is one for each line, the empty ones too', () => {
    expect(plain('a\n\nb').map((line) => line.html)).toEqual(['a', '', 'b']);
  });

  it('it hangs from where the line starts, and a comment from its first word', () => {
    expect(plain('go();\n    go();').map((line) => line.hang)).toEqual([2, 6]);
    expect(plain('// a word\n  // a word\n# a word').map((line) => line.hang)).toEqual([3, 5, 2]);
  });

  it('a line is found by the code it has, whatever its colors: the first one', () => {
    const lines = colored('let a = 1; // one\n// b\n// c\ngo(a);\ngo(a);');
    expect(lineWith(lines, 'go(a)')).toBe(2);
    expect(lineWith(lines, 'let a')).toBe(0);
    expect(lineWith(lines, 'stop')).toBe(-1);
    expect(lineWith(lines, null)).toBe(-1);
  });

  it('what is open when a line ends goes on in the next one', () => {
    const html = '<span class="c">/*\n<span class="t">@a</span>\n*/</span>\nend';
    expect(codeLines('/*\n@a\n*/\nend', html).map((line) => line.html)).toEqual([
      '<span class="c">/*</span>',
      '<span class="c"><span class="t">@a</span></span>',
      '<span class="c">*/</span>',
      'end',
    ]);
  });
});

describe('codeLines: a comment is not cut in the middle of a sentence', () => {
  it('its lines go together, each with its own bars for when they do fit', () => {
    const [text, code] = colored('  // They wait in\n  // line. All of them.\n  go();');
    expect(text.html).toBe(`  ${comment('// They wait in')}`);
    expect(text.more).toEqual([
      { mark: `  ${comment('// ')}`, html: comment('line. All of them.') },
    ]);
    expect(code.html).toBe('  go();');
    expect(code.more).toEqual([]);
    expect(plain('# Two lines\n# of text')[0].more).toEqual([{ mark: '# ', html: 'of text' }]);
  });

  it('another thing is not the same text: code, a list, or a comment further in', () => {
    const apart = (source: string) => colored(source).map((line) => line.more.length);
    expect(apart('// It fails.\n// this.fails();')).toEqual([0, 0]);
    expect(apart('// Anywhere:\n//   go();')).toEqual([0, 0]);
    expect(apart('// One\n  // two')).toEqual([0, 0]);
    expect(apart('// One\n\n// two')).toEqual([0, 0, 0]);
  });

  it('the one at the end of a line of code comes apart, to go below whole', () => {
    const [line] = colored('let kept = null; // only one');
    expect(line.html).toBe('let kept = null; ');
    expect(line.remark).toBe(comment('// only one'));

    const word = '<span class="hljs-keyword">let</span> a; ';
    expect(codeLines('let a; // b', word + comment('// b'))[0]).toMatchObject({
      html: word,
      remark: comment('// b'),
    });
    expect(colored('  // alone')[0].remark).toBe('');
  });
});

describe('codeLines: the code of the lessons', () => {
  hljs.registerLanguage('typescript', typescript);
  const page = document.createElement('div');
  const textOf = (html: string) => {
    page.innerHTML = html;
    return page.textContent;
  };

  it('comes out whole, line by line', () => {
    const sources = EXAMPLES.flatMap(({ id, snippets }) => [
      ...Object.values(snippets),
      ...Object.values(ANGULAR_CODE[id] ?? {}).flatMap((as) => (as === 'same' ? [] : [as.code])),
    ]);
    expect(sources.length).toBeGreaterThan(40);
    for (const source of sources) {
      const shown = codeLines(source, hljs.highlight(source, { language: 'typescript' }).value);
      const lines = shown.flatMap((line) => [
        textOf(line.html + line.remark),
        ...line.more.map((more) => textOf(more.mark + more.html)),
      ]);
      expect(lines.join('\n')).toBe(source);
    }
  });
});
