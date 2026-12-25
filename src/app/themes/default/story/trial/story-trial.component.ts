import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { ThemeService } from '../../../../theming/theme.service';
import { MinuteComponent } from './minute.component';
import { SixBoxesComponent } from './six-boxes.component';

/**
 * The screens that are being tried out. They have an address and no link: whoever decides gets
 * it. Each one downloads its own code, so the rest of the game doesn't carry it.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-story-trial',
  imports: [MinuteComponent, RouterLink, SixBoxesComponent],
  template: `
    @switch (id()) {
      @case ('seis-cajas') {
        @defer (on immediate) {
          <default-six-boxes />
        }
      }
      @case ('un-minuto') {
        @defer (on immediate) {
          <default-minute />
        }
      }
      @default {
        <p>
          Acá no hay nada para probar.
          <a class="pp-btn" [routerLink]="['/t', themeId()]">Ir al inicio</a>
        </p>
      }
    }
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
      font-size: var(--fs-body);
    }
  `,
})
export class StoryTrialComponent {
  protected readonly themeId = inject(ThemeService).activeId;
  protected readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('id'))),
  );
}
