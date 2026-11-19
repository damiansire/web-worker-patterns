import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import hljs from 'highlight.js/lib/core';
import typescript from 'highlight.js/lib/languages/typescript';
import { CodeBlockContract } from '../../../ui-contracts/code-block.contract';

hljs.registerLanguage('typescript', typescript);

/** Bloque de código default: una ficha de papel con el nombre del archivo arriba. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-code-block',
  template: `
    <figure class="e-code">
      @if (label(); as l) {
        <figcaption>{{ l }}</figcaption>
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
        padding: 5px 12px;
        border-bottom: 1px solid var(--pp-line-strong);
        background: var(--pp-card-2);
        color: var(--ink-muted);
        font-family: var(--font-mono);
        font-size: 11px;
        font-weight: 700;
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
        white-space: pre;
      }
    `,
  ],
})
export class DefaultCodeBlock implements CodeBlockContract {
  readonly code = input('');
  readonly label = input<string | null>(null);

  protected readonly highlighted = computed(() => {
    const src = this.code();
    if (!src) return '';
    return hljs.highlight(src, { language: 'typescript' }).value;
  });
}
