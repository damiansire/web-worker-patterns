import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { SharedWorkerDemoService } from '../../../../core/services/shared-worker-demo.service';
import { DefaultButton } from '../../primitives/default-button.component';
import { sharedTabsLine } from '../lesson-lines';
import { LessonStage } from '../lesson-stage.service';

/** Lesson 08: one worker keeps a single number for every tab. The other tab is a real one. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-shared-worker-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton],
  template: `
    <div class="s-tabs">
      <section class="s-tab">
        <h3>Esta pestaña</h3>
        <output class="s-n" [class.is-odd]="tabs.count() % 2">{{ tabs.count() }}</output>
        <default-button variant="worker" (pressed)="tabs.add()">+1</default-button>
      </section>
      <section class="s-tab" [class.is-empty]="!tabs.others()">
        <h3>
          @if (tabs.drawn()) {
            Otra, dibujada
          } @else {
            {{ tabs.others() > 1 ? 'Las otras ' + tabs.others() : 'La otra pestaña' }}
          }
        </h3>
        @if (tabs.others()) {
          <span class="s-n" [class.is-odd]="tabs.count() % 2">{{ tabs.count() }}</span>
        } @else {
          <span class="s-n s-n--none" aria-hidden="true">?</span>
        }
        @if (tabs.drawn()) {
          <default-button variant="worker" (pressed)="tabs.add(true)">+1</default-button>
        } @else if (tabs.others()) {
          <p class="e-sub s-there">Sumá allá también.</p>
        } @else {
          <a
            class="pp-btn pp-btn--pop pp-btn--main"
            target="_blank"
            [href]="url"
            (click)="open($event)"
          >
            Abrir otra pestaña
          </a>
        }
      </section>
    </div>
    <p class="e-sub s-last">
      @switch (tabs.lastByMe()) {
        @case (true) {
          El último +1 salió de esta pestaña.
        }
        @case (false) {
          El último +1 salió de otra pestaña.
        }
      }
    </p>
  `,
  styles: `
    .s-tabs {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }
    /* A little browser window. */
    .s-tab {
      display: grid;
      grid-template-rows: auto auto minmax(2.9em, auto);
      align-content: start;
      place-items: center;
      gap: 10px;
      padding-bottom: 14px;
      border: 1.5px solid var(--ink);
      border-radius: 12px;
      background: var(--pp-card);
      overflow: hidden;
    }
    /* Narrow, the link takes two lines: its place stays when there is another tab. */
    @container e-demo (max-width: 560px) {
      .s-tab {
        grid-template-rows: auto auto minmax(3.8em, auto);

        .pp-btn {
          margin-inline: 10px;
        }
      }
    }
    h3 {
      justify-self: stretch;
      padding: 0.45em 0.9em;
      border-bottom: 1.5px solid var(--ink);
      background: var(--pp-sand);
      font-size: var(--fs-label);
      font-weight: 800;
    }
    .s-tab.is-empty {
      border-style: dashed;
      background: none;

      h3 {
        border-bottom-style: dashed;
        background: none;
      }
    }
    .s-n {
      font-size: calc(2.8 * var(--fs-body));
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      line-height: 1;
      animation: s-even 0.32s ease-out;
    }
    /* The same jump with another name: it plays again with each new number. */
    .s-n.is-odd {
      animation-name: s-odd;
    }
    .s-n--none {
      color: var(--pp-line-strong);
      animation: none;
    }
    @keyframes s-even {
      from {
        transform: scale(1.35);
      }
    }
    @keyframes s-odd {
      from {
        transform: scale(1.35);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .s-n {
        animation: none;
      }
    }
    .s-last {
      min-height: 1.4em;
    }
  `,
})
export class SharedWorkerDemo {
  protected readonly tabs = inject(SharedWorkerDemoService);
  protected readonly url = location.href;

  constructor() {
    const example = inject(ExampleLayoutController).example();
    if (example) this.tabs.open(example);
    inject(DestroyRef).onDestroy(() => this.tabs.close());
    inject(LessonStage).play({
      line: () =>
        sharedTabsLine({
          drawn: this.tabs.drawn(),
          others: this.tabs.others(),
          count: this.tabs.count(),
          together: this.tabs.together(),
        }),
      done: this.tabs.together,
      workers: () => [{ mood: this.tabs.together() ? 'glad' : 'idle' }],
    });
  }

  /**
   * A small window over the list of levels, to see both numbers change at once. Where there
   * are no windows (a phone) it is a tab; if the browser blocks it, the link does its job.
   */
  protected open(event: Event): void {
    const top = screenY + outerHeight - innerHeight;
    const size = `width=430,height=${Math.min(820, innerHeight)}`;
    if (window.open(this.url, '_blank', `popup,${size},left=${screenX},top=${top}`)) {
      event.preventDefault();
    }
  }
}
