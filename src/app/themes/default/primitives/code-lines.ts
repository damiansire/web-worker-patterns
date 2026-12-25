export interface CodeLine {
  html: string;
  /** Where it goes on when it does not fit, in characters from the left edge. */
  hang: number;
}

/**
 * Colored code, line by line: the panel is narrower than some of them, and a line cut in two has
 * to look like one. A color left open when a line ends goes on in the next one.
 */
export function codeLines(source: string, html: string): CodeLine[] {
  const starts = source.split('\n').map(hangOf);
  const open: string[] = [];
  return html.split('\n').map((line, i) => {
    const before = open.join('');
    for (const tag of line.match(/<span[^>]*>|<\/span>/g) ?? []) {
      if (tag === '</span>') open.pop();
      else open.push(tag);
    }
    return { html: before + line + '</span>'.repeat(open.length), hang: starts[i] };
  });
}

/** Under the words, if it is a comment; anything else, one step further in. */
function hangOf(line: string): number {
  const [start] = line.match(/^\s*(\/\/ |# )?/)!;
  return start.length + (start.trim() ? 0 : 2);
}
