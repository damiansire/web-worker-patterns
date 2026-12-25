import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { DefaultExampleLayoutComponent } from '../../example-layout/default-example-layout.component';
import { MinuteComponent } from './minute.component';
import { SixBoxesComponent } from './six-boxes.component';

/**
 * The screens that are being tried out. They have an address and no link: whoever decides gets
 * it. Each one downloads its own code, so the rest of the game doesn't carry it.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-story-trial',
  imports: [DefaultExampleLayoutComponent, MinuteComponent, SixBoxesComponent],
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
        <!-- An address with nothing behind it, as any other. -->
        @defer (on immediate) {
          <default-example-layout />
        }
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
  protected readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('id'))),
  );
}
