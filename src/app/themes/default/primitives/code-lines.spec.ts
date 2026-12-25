import { codeLines } from './code-lines';

const plain = (source: string) => codeLines(source, source);

describe('codeLines: a line that does not fit goes on further in', () => {
  it('there is one for each line, the empty ones too', () => {
    expect(plain('a\n\nb').map((line) => line.html)).toEqual(['a', '', 'b']);
  });

  it('it hangs from where the line starts, and a comment from its first word', () => {
    expect(plain('go();\n    go();').map((line) => line.hang)).toEqual([2, 6]);
    expect(plain('// a word\n  // a word\n# a word').map((line) => line.hang)).toEqual([3, 5, 2]);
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
