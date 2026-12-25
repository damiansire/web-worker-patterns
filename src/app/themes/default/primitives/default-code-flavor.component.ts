import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CodeFlavor } from '../../../core/domain/examples/code-flavor';
import { CodeFlavorService } from '../../../core/services/code-flavor.service';

const FLAVORS: readonly { id: CodeFlavor; label: string }[] = [
  { id: 'js', label: 'JavaScript' },
  { id: 'angular', label: 'Angular' },
];

/** For whoever has never heard of Angular: what it is, and that it can be skipped. */
const WHICH: Readonly<Record<CodeFlavor, string>> = {
  js: 'Angular: una herramienta para armar páginas. Es opcional.',
  angular: 'Lo mismo, con Angular. ¿No lo usás? Volvé a JavaScript.',
};

/**
 * The switch above every block of code, and what it means: the same idea in plain JavaScript or
 * in Angular. It writes the site-wide choice, so every code block on screen changes together.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-code-flavor',
  template: `
    <div class="cf" role="group" aria-label="Ver el código en">
      @for (f of flavors; track f.id) {
        <button
          type="button"
          class="cf-btn"
          [attr.aria-pressed]="code.flavor() === f.id"
          (click)="code.choose(f.id)"
        >
          {{ f.label }}
        </button>
      }
    </div>
    <p>{{ which() }}</p>
  `,
  styles: [
    `
      :host {
        display: grid;
        gap: 8px;
      }
      .cf {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 3px;
        padding: 3px;
        border: 1px solid var(--pp-line-strong);
        border-radius: 10px;
        background: var(--pp-well);
      }
      .cf-btn {
        min-height: 2.6em;
        padding: 0 14px;
        border: 1px solid transparent;
        border-radius: 7px;
        background: none;
        color: var(--ink-muted);
        font: 600 var(--fs-label) / 1 var(--font-body);
        cursor: pointer;
      }
      @media (pointer: coarse) {
        .cf-btn {
          min-height: 44px;
        }
      }
      .cf-btn:hover {
        background: rgba(80, 60, 35, 0.07);
        color: var(--ink);
      }
      .cf-btn[aria-pressed='true'] {
        border-color: var(--ink);
        background: var(--pp-green);
        box-shadow: var(--pp-flat);
        color: var(--ink);
        font-weight: 800;
      }
      p {
        color: var(--pp-ink-2);
        font-size: var(--fs-label);
        line-height: 1.5;
        text-wrap: pretty;
      }
    `,
  ],
})
export class DefaultCodeFlavor {
  protected readonly code = inject(CodeFlavorService);
  protected readonly flavors = FLAVORS;
  protected readonly which = computed(() => WHICH[this.code.flavor()]);
}
