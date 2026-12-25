export interface CodeLine {
  /** As it was written, without colors. */
  text: string;
  html: string;
  /** Where it goes on when it does not fit, in characters from the left edge. */
  hang: number;
  /** The comment at the end of a line of code. On a phone, if it doesn't fit it goes above. */
  remark: string;
  /** The other lines of the same comment. On a phone they are one text, without their marks. */
  more: { mark: string; html: string }[];
}

/**
 * Colored code, line by line: the panel is narrower than some of them, and a line cut in two has
 * to look like one. A color left open when a line ends goes on in the next one.
 */
export function codeLines(source: string, html: string): CodeLine[] {
  const texts = source.split('\n');
  const open: string[] = [];
  const lines: CodeLine[] = [];
  let above: Comment | null = null;
  html.split('\n').forEach((raw, i) => {
    const before = open.join('');
    for (const tag of raw.match(/<span[^>]*>|<\/span>/g) ?? []) {
      if (tag === '</span>') open.pop();
      else open.push(tag);
    }
    const line = before + raw + '</span>'.repeat(open.length);

    const comment = commentOf(line);
    if (comment && above && goesOn(above, comment)) {
      lines.at(-1)!.more.push({ mark: comment.mark, html: comment.html });
    } else {
      const [, code, remark] = line.match(REMARK) ?? [null, line, ''];
      const text = texts[i];
      lines.push({ text, html: code, hang: hangOf(text), remark, more: [] });
    }
    above = comment;
  });
  return lines;
}

/** Which is the first line that has some code in it; -1 if none does. */
export function lineWith(lines: readonly CodeLine[], code: string | null): number {
  return code ? lines.findIndex(({ text }) => text.includes(code)) : -1;
}

/** Under the words, if it is a comment; anything else, one step further in. */
function hangOf(line: string): number {
  const [start] = line.match(/^\s*(\/\/ |# )?/)!;
  return start.length + (start.trim() ? 0 : 2);
}

/** A comment after some code, in the same line. */
const REMARK =
  /^(\s*[^\s<].*?|\s*<span class="(?!hljs-comment).*?)(<span class="hljs-comment">.*<\/span>)$/;

interface Comment {
  /** What says that it is one, with the space before it. */
  mark: string;
  words: string;
  html: string;
}

/** A line that is only a comment. With more than one space after its mark, it is not prose. */
function commentOf(line: string): Comment | null {
  const [, indent, open = '', mark, words, close = ''] =
    line.match(/^(\s*)(<span class="hljs-comment">)?(\/\/ |# )(\S.*?)(<\/span>)?$/) ?? [];
  if (!words) return null;
  return { mark: indent + open + mark + close, words, html: open + words + close };
}

/** After a full stop, prose starts with a capital letter: anything else is another thing. */
function goesOn(above: Comment, below: Comment): boolean {
  if (above.mark !== below.mark) return false;
  return !(above.words.endsWith('.') && /^\p{Ll}/u.test(below.words));
}
