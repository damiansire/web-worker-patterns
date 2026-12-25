import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ExampleContent } from '../../../core/domain/examples/example-content.model';

/** The long text of a lesson, for whoever wants it: it waits closed behind a button. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-lesson-notes',
  template: `
    @let c = content();
    <p class="n-lead">{{ c.summary }}</p>
    @if (c.takeaways; as points) {
      <h3>{{ points.title }}</h3>
      <ul>
        @for (item of points.items; track $index) {
          <li>{{ item }}</li>
        }
      </ul>
      @if (points.tip; as tip) {
        <p class="pp-callout pp-callout--green n-tip">
          <span class="pp-callout-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16">
              <path
                d="M5.6 10.4a4.2 4.2 0 1 1 4.8 0c-.5.4-.7.9-.7 1.6H6.3c0-.7-.2-1.2-.7-1.6zM6.6 14.3h2.8"
              />
            </svg>
          </span>
          <span>{{ tip }}</span>
        </p>
      }
    }
    @if (c.note; as note) {
      <details>
        <summary>Para saber más</summary>
        <p>{{ note }}</p>
      </details>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 14px;
      min-width: 0;
      font-size: var(--fs-body);
      line-height: 1.55;
      overflow-wrap: anywhere; /* navigator.hardwareConcurrency, in a small phone */
    }
    h3,
    summary {
      font-size: 1em;
      font-weight: 800;
    }
    ul {
      display: grid;
      gap: 10px;
      list-style: none;
    }
    li {
      position: relative;
      padding-left: 1.4em;
    }
    li::before {
      content: '';
      position: absolute;
      left: 2px;
      top: 0.5em;
      width: 0.6em;
      height: 0.6em;
      border: 1.4px solid var(--ink);
      border-radius: 0.2em;
      background: var(--pp-sand);
    }
    .n-tip {
      font-size: 1em;
    }
    svg {
      width: 15px;
      height: 15px;
      fill: none;
      stroke: var(--ink);
      stroke-width: 1.4;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    summary {
      padding-block: 11px;
      cursor: pointer;
    }
    details p {
      color: var(--pp-ink-2);
    }
  `,
})
export class LessonNotes {
  readonly content = input.required<ExampleContent>();
}
