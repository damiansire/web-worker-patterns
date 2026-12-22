/**
 * The two ways the site shows its code: plain JavaScript, or the same idea written as an
 * Angular piece (a component or a service). Pure logic: it knows no framework and no theme.
 */
export type CodeFlavor = 'js' | 'angular';

/** A snippet written the Angular way: its own file and its own code. */
export interface AngularVersion {
  file: string;
  code: string;
  /** What Angular adds, when the plain explanation is not enough. */
  note?: string;
}

/**
 * How a snippet reads in Angular. `'same'` is a decision, not a gap: the file does not change
 * (the worker script is the usual case) and the page says so.
 */
export type InAngular = AngularVersion | 'same';

/** A snippet with its two versions. */
export interface Snippet {
  file: string;
  code: string;
  angular: InAngular;
}

/** A snippet ready to draw, already in the chosen flavor. */
export interface ShownSnippet {
  file: string;
  code: string;
  note?: string;
  /** Shown in Angular, but the file is the same one as without Angular. */
  same: boolean;
}

export function inFlavor(snippet: Snippet, flavor: CodeFlavor): ShownSnippet {
  const { file, code, angular } = snippet;
  if (flavor === 'js') return { file, code, same: false };
  // The Angular CLI compiles TypeScript: the shared files only change their extension.
  if (angular === 'same') return { file: file.replace(/\.js$/, '.ts'), code, same: true };
  return { ...angular, same: false };
}
