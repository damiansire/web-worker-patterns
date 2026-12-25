import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { CodeFlavor, inFlavor } from '../../../../core/domain/examples/code-flavor';
import { CodeFlavorService } from '../../../../core/services/code-flavor.service';
import { DefaultCodeBlock } from '../../primitives/default-code-block.component';
import { DefaultCodeFlavor } from '../../primitives/default-code-flavor.component';
import { ScriptedScene } from '../story.levels';
import { LevelFace } from './level-face.component';
import { LEVEL_CODE } from './level.code';
import type { Cast } from './level.play';

/** For whoever has never heard of Angular: what it is, and that it can be skipped. */
const WHICH: Readonly<Record<CodeFlavor, string>> = {
  js: 'Angular: una herramienta para armar páginas. Es opcional.',
  angular: 'Lo mismo, con Angular. ¿No lo usás? Volvé a JavaScript.',
};

/**
 * The code of what happened in the scene, in the order it happened. It doesn't write itself nor
 * appears by pieces: it comes whole, when the play is over, and stays still to be read.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-level-code',
  imports: [DefaultCodeBlock, DefaultCodeFlavor, LevelFace],
  template: `
    <header>
      <default-code-flavor />
      <p>{{ which() }}</p>
    </header>
    <ol>
      @for (step of steps(); track $index) {
        <li>
          <p class="note">
            <b>{{ $index + 1 }}</b>
            <default-level-face [who]="step.who" />
            <span>{{ step.note }}</span>
          </p>
          <default-code-block [label]="step.file" [code]="step.code" [badge]="step.badge" />
        </li>
      }
    </ol>
  `,
  styles: [
    `
      :host {
        display: grid;
        gap: 1em;
        font-size: var(--fs-body);
      }
      default-code-flavor {
        max-width: 24em;
      }
      header p {
        margin-top: 0.5em;
        color: var(--ink-muted);
        font-size: 0.9em;
        line-height: 1.4;
        text-wrap: pretty;
      }
      ol {
        display: grid;
        gap: 1.3em;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        display: grid;
        gap: 0.5em;
        min-width: 0;
      }
      .note {
        display: flex;
        align-items: center;
        gap: 0.55em;
        font-weight: 600;
        line-height: 1.35;
      }
      .note b {
        flex: none;
        display: grid;
        place-items: center;
        width: 1.6em;
        height: 1.6em;
        border: 1.5px solid var(--ink);
        border-radius: 50%;
        background: var(--pp-well);
        font-size: 0.9em;
        font-weight: 800;
      }
    `,
  ],
})
export class LevelCode {
  readonly scene = input.required<ScriptedScene>();
  private readonly flavor = inject(CodeFlavorService).flavor;
  protected readonly which = computed(() => WHICH[this.flavor()]);
  protected readonly steps = computed(() =>
    LEVEL_CODE[this.scene()].map((step) => {
      const shown = inFlavor(step, this.flavor());
      const who = tellerOf(step.file);
      return { ...shown, note: step.note, who, badge: badgeOf(shown, step.waits) };
    }),
  );
}

/** Each piece is told by whoever is going to do what it says. */
function tellerOf(file: string): Cast {
  if (file.endsWith('.css')) return 'compositor';
  return file === 'worker.js' ? 'worker' : 'main';
}

function badgeOf({ file, same }: { file: string; same: boolean }, waits?: boolean): string | null {
  if (waits) return 'espera la respuesta';
  if (file.endsWith('.css')) return 'es CSS, no JavaScript';
  return same ? 'igual en Angular' : null;
}
