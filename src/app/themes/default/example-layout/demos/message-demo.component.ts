import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { DefaultButton } from '../../primitives/default-button.component';

/** Lesson 03: a message goes to the worker and its answer comes back. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-message-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton],
  template: `
    @if (ctl.exchangeError(); as err) {
      <p class="pp-callout e-foot e-danger" role="alert">⚠ {{ err }}</p>
    }
    <div class="e-send">
      <input
        #msg
        class="e-input"
        value="hola"
        placeholder="escribí un mensaje…"
        aria-label="Mensaje para enviar al worker"
        (keyup.enter)="ctl.send(msg.value); msg.value = ''"
      />
      <default-button
        variant="solid"
        [disabled]="ctl.pending()"
        (pressed)="ctl.send(msg.value); msg.value = ''"
      >
        Enviar
      </default-button>
      @if (ctl.messages().length) {
        <default-button (pressed)="ctl.resetExchange()">Reiniciar</default-button>
      }
    </div>
    @if (ctl.messages().length) {
      <div class="e-dialogue">
        @for (m of ctl.messages(); track m.direction + m.id) {
          <div class="e-msg" [attr.data-dir]="m.direction">
            <p class="e-msg-line">
              <span class="e-msg-who">{{ m.direction === 'out' ? 'Main →' : '← Worker' }}</span>
              <span class="e-msg-text">{{ m.text }}</span>
              @if (m.meta) {
                <span class="e-msg-meta"> · {{ m.meta }}</span>
              }
            </p>
            @if (m.roundTripMs != null) {
              <p class="e-msg-rt">ida y vuelta: {{ ctl.fmtMs(m.roundTripMs) }} ms</p>
            }
          </div>
        }
        @if (ctl.pending()) {
          <div class="e-msg e-msg-wait" data-dir="in">
            <p class="e-msg-line">
              <span class="e-msg-who">← Worker</span>
              <span class="e-msg-text">procesando…</span>
            </p>
          </div>
        }
      </div>
      <p class="e-hint">
        El primero suele tardar más: incluye arrancar el worker. Mandá otro y compará.
      </p>
    } @else {
      <p class="e-hint">
        Mandá un mensaje: sale hacia el worker (→) y él contesta (←) con el mismo texto en
        mayúsculas.
      </p>
    }
  `,
  styles: `
    .e-msg {
      max-width: 84%;
      padding: 7px 12px;
      border: 1px solid var(--pp-ink-2);
      border-radius: 10px;
      box-shadow: var(--pp-flat);
      animation: wwp-seg-in 0.18s ease-out;
    }
    .e-msg[data-dir='out'] {
      align-self: flex-start;
      background: var(--pp-peach);
    }
    .e-msg[data-dir='in'] {
      align-self: flex-end;
      background: var(--pp-violet);
    }
    .e-msg-wait {
      border-style: dashed;
      box-shadow: none;
    }
    .e-msg-line {
      font-size: 13px;
      line-height: 1.45;
      overflow-wrap: anywhere;
    }
    .e-msg-who {
      margin-right: 8px;
      font-weight: 800;
    }
    .e-msg-meta,
    .e-msg-rt {
      color: var(--pp-ink-2);
    }
    .e-msg-rt {
      margin-top: 2px;
      font-size: 11.5px;
    }
  `,
})
export class MessageDemo {
  protected readonly ctl = inject(ExampleLayoutController);
}
