import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import hljs from 'highlight.js/lib/core';
import css from 'highlight.js/lib/languages/css';
import plaintext from 'highlight.js/lib/languages/plaintext';
import typescript from 'highlight.js/lib/languages/typescript';
import { CodeBlockContract } from '../../../ui-contracts/code-block.contract';
import { codeLines, lineWith } from './code-lines';

hljs.registerLanguage('css', css);
hljs.registerLanguage('plaintext', plaintext);
hljs.registerLanguage('typescript', typescript);

/** Everything else is JavaScript or TypeScript. */
const LANGUAGE_BY_EXTENSION: Record<string, string> = { css: 'css', txt: 'plaintext' };

/** Bloque de código default: una ficha de papel con el nombre del archivo arriba. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-code-block',
  template: `
    <figure class="e-code">
      @if (label(); as l) {
        <figcaption>
          <span>{{ l }}</span>
          @if (badge(); as b) {
            <small>{{ b }}</small>
          }
        </figcaption>
      }
      <!-- One line of the page: inside a pre, any space or jump would be seen. -->
      <!-- prettier-ignore -->
      <pre><code>@for (line of lines(); track $index) {<span class="code-line" [class.has-remark]="line.remark" [class.is-marked]="$index === marked()" [attr.tabindex]="$index === marked() ? -1 : null" [style.--hang]="line.hang"><span [innerHTML]="line.html || '<br>'"></span>@if (line.remark) {<span class="code-remark" [innerHTML]="line.remark"></span>}@for (more of line.more; track $index) {<span class="code-more"><span class="code-mark" [innerHTML]="more.mark"></span><span [innerHTML]="more.html"></span></span>}</span>}</code></pre>
    </figure>
  `,
  styles: [
    `
      /* min-width: 0: the <pre> scrolls inside instead of stretching what holds it. */
      :host {
        display: block;
        min-width: 0;
        container-type: inline-size;
      }
      .e-code {
        margin: 0;
        background: var(--pp-well);
        border: 1px solid var(--pp-ink-2);
        border-radius: 9px;
        box-shadow: var(--pp-flat);
        overflow: hidden;
      }
      figcaption {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        justify-content: space-between;
        gap: 2px 10px;
        padding: 5px 12px;
        border-bottom: 1px solid var(--pp-line-strong);
        background: var(--pp-card-2);
        color: var(--ink-muted);
        font-family: var(--font-mono);
        font-size: var(--fs-label);
        font-weight: 700;
      }
      small {
        color: var(--accent-ink);
        font-size: 1em;
      }
      pre {
        margin: 0;
        padding: 11px 12px;
        overflow-x: auto;
        scrollbar-width: thin;
      }
      code {
        font-family: var(--font-mono);
        font-size: var(--fs-label);
        line-height: 1.6;
        color: var(--ink);
        /* The code as it is typed: "=>" stays two characters, not an arrow. */
        font-variant-ligatures: none;
        white-space: pre;
      }
      .code-line {
        display: block;
        padding-left: calc(var(--hang) * 1ch);
        text-indent: calc(var(--hang) * -1ch);
      }
      /* It takes the focus so whoever does not see it hears it; it is not a control. */
      .is-marked {
        outline: none;
        border-radius: 3px;
        background: var(--pp-sand);
        box-shadow: 0 0 0 3px var(--pp-sand);
      }
      .code-more {
        display: block;
      }
      /* Side panel or phone: a long line wraps, so no code hides behind a sideways scroll. */
      @container (max-width: 78ch) {
        pre {
          padding-inline: 10px;
        }
        code {
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }
      }
      /* Phone: a comment is one text and not the lines it was written in, and the remark that
         doesn't fit after its line goes above it, whole. */
      @container (max-width: 430px) {
        .code-more {
          display: inline;
        }
        .code-more::before {
          content: ' ';
        }
        .code-mark {
          display: none;
        }
        .has-remark {
          display: flex;
          flex-wrap: wrap-reverse;
          padding-left: 0;
          text-indent: 0;
        }
        .has-remark > :first-child {
          padding-left: calc(var(--hang) * 1ch);
          text-indent: calc(var(--hang) * -1ch);
        }
        .code-remark {
          margin-left: calc((var(--hang) - 2) * 1ch);
        }
      }
    `,
  ],
})
export class DefaultCodeBlock implements CodeBlockContract {
  readonly code = input('');
  /** The file name; its extension also picks the colors. */
  readonly label = input<string | null>(null);
  /** A short remark next to the file name. */
  readonly badge = input<string | null>(null);
  /** Some code to look for: the first line that has it is marked. */
  readonly mark = input<string | null>(null);
  protected readonly marked = computed(() => lineWith(this.lines(), this.mark()));

  protected readonly lines = computed(() => {
    const src = this.code();
    if (!src) return [];
    const extension = this.label()?.split('.').at(-1) ?? '';
    const language = LANGUAGE_BY_EXTENSION[extension] ?? 'typescript';
    return codeLines(src, hljs.highlight(src, { language }).value);
  });
}
