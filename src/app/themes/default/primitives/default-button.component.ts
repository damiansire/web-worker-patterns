import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ButtonBehavior } from '../../../ui-contracts/button-behavior.directive';

/**
 * Botón default: la pieza `pp-btn` del kit del theme (liso por defecto; el
 * `solid`, que es la acción recomendada, salta con `pp-btn--pop`). El aspecto
 * vive en `styles/_theme.scss`; acá solo se acomoda el botón dentro de su host.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-button',
  hostDirectives: [
    { directive: ButtonBehavior, inputs: ['variant', 'disabled'], outputs: ['pressed'] },
  ],
  template: `
    <button
      type="button"
      class="e-btn pp-btn"
      [class.pp-btn--pop]="behavior.variant() !== 'ghost'"
      [class.pp-btn--main]="behavior.variant() === 'main'"
      [class.pp-btn--worker]="behavior.variant() === 'worker'"
      [attr.data-variant]="behavior.variant()"
      [attr.aria-disabled]="behavior.disabled() || null"
      (click)="press()"
    >
      <ng-content />
    </button>
  `,
  styles: [
    `
      /* El host mide lo que el botón; si lo estiran (una fila de dos), el botón lo llena. */
      :host {
        display: inline-flex;
        max-width: 100%;
      }
      .e-btn {
        flex: 1;
        min-width: 0;
      }
    `,
  ],
})
export class DefaultButton {
  protected readonly behavior = inject(ButtonBehavior);

  /** aria-disabled, not disabled: whoever plays with the keyboard keeps the focus here. */
  protected press(): void {
    if (!this.behavior.disabled()) this.behavior.pressed.emit();
  }
}
