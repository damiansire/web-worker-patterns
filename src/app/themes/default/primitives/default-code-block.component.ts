import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import hljs from 'highlight.js/lib/core';
import css from 'highlight.js/lib/languages/css';
import plaintext from 'highlight.js/lib/languages/plaintext';
import typescript from 'highlight.js/lib/languages/typescript';
import { CodeBlockContract } from '../../../ui-contracts/code-block.contract';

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
      <pre><code [innerHTML]="highlighted()"></code></pre>
    </figure>
  `,
  styles: [
    `
      /* min-width: 0 deja que el <pre> scrollee adentro en vez de estirar el contenedor. */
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
        font-size: 11px;
        font-weight: 700;
      }
      small {
        color: var(--accent-ink);
        font-size: 10.5px;
      }
      pre {
        margin: 0;
        padding: 11px 12px;
        overflow-x: auto;
        scrollbar-width: thin;
      }
      code {
        font-family: var(--font-mono);
        font-size: 12px;
        line-height: 1.6;
        color: var(--ink);
        /* The code as it is typed: "=>" stays two characters, not an arrow. */
        font-variant-ligatures: none;
        white-space: pre;
      }
      /* Side panel or phone: a long line wraps, so no code hides behind a sideways scroll. */
      @container (max-width: 620px) {
        pre {
          padding-inline: 10px;
        }
        code {
          font-size: 11.5px;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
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

  protected readonly highlighted = computed(() => {
    const src = this.code();
    if (!src) return '';
    const extension = this.label()?.split('.').at(-1) ?? '';
    const language = LANGUAGE_BY_EXTENSION[extension] ?? 'typescript';
    return hljs.highlight(src, { language }).value;
  });
}
