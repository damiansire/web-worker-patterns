import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import {
  BOX_BYTES,
  Handing,
  TransferDemoService,
} from '../../../../core/services/transfer-demo.service';
import { formatTime } from '../../../../core/utils/format-time';
import { DefaultButton } from '../../primitives/default-button.component';
import { LessonBar } from '../lesson-bar.component';
import { transferLine } from '../lesson-lines';
import { LessonStage } from '../lesson-stage.service';

const WAYS: { how: Handing; name: string }[] = [
  { how: 'copy', name: 'Copiarla' },
  { how: 'give', name: 'Darla' },
];
/** The bars never show less than a frame: next to it, giving a box is nothing. */
const FRAME_MS = 16.7;
/** With no box left, another one is seen arriving before it leaves too. */
const REFILL_MS = 350;

/** Lesson 07: the same box copied or given, who has it afterwards and what it cost main. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-transfer-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton, LessonBar],
  template: `
    @if (svc.error(); as error) {
      <p class="pp-callout e-foot e-danger" role="alert">El worker falló: {{ error }}</p>
    }
    <div class="b-shelf">
      <p>
        <span class="e-sub">Tiene main</span>
        <b class="b-box" [class.is-empty]="!svc.mainBytes()">{{ mb(svc.mainBytes()) }} MB</b>
      </p>
      <p>
        <span class="e-sub">Tiene el worker</span>
        <b class="b-box" [class.is-empty]="!workerBytes()">{{ mb(workerBytes()) }} MB</b>
      </p>
    </div>
    <div class="e-runs">
      @for (way of ways; track way.how) {
        <default-button variant="main" [disabled]="traveling()" (pressed)="send(way.how)">
          {{ way.name }}
        </default-button>
        <default-lesson-bar
          [value]="svc.mainMs()[way.how] ?? null"
          [full]="longest()"
          [text]="time(way.how)"
        />
      }
    </div>
    <p class="e-sub">La barra es el rato que main estuvo ocupado mandándola.</p>
  `,
  styles: `
    .b-shelf {
      display: flex;
      justify-content: space-between;
      gap: 1em;

      p {
        display: grid;
        gap: 0.3em;
      }
      p:last-child {
        justify-items: end;
      }
    }
    .b-box {
      --b-tape: color-mix(in srgb, var(--pp-gold) 40%, var(--pp-sand));
      display: grid;
      place-items: center;
      width: 6.5em;
      height: 3.4em;
      border: 2px solid var(--ink);
      border-radius: 0.35em;
      background:
        linear-gradient(var(--b-tape), var(--b-tape)) center / 1.1em 100% no-repeat,
        var(--pp-sand);
      box-shadow: 2px 3px 0 var(--ink);
    }
    .b-box.is-empty {
      border: 2px dashed var(--pp-line-strong);
      background: none;
      box-shadow: none;
      color: var(--ink-muted);
      font-weight: 500;
    }
    default-lesson-bar {
      --bar: var(--pp-peach-2);
      --bar-text: 4.4em;
    }
  `,
})
export class TransferDemo {
  protected readonly svc = inject(TransferDemoService);
  private readonly example = inject(ExampleLayoutController).example;
  private readonly stage = inject(LessonStage);

  protected readonly ways = WAYS;
  protected readonly workerBytes = signal(0);
  protected readonly traveling = signal(false);
  private readonly last = signal<Handing | null>(null);
  protected readonly longest = computed(() =>
    Math.max(FRAME_MS, ...Object.values(this.svc.mainMs())),
  );

  constructor() {
    this.open();
    inject(DestroyRef).onDestroy(() => this.svc.reset());
    this.stage.play({
      line: () => transferLine({ last: this.last(), copyMs: this.svc.mainMs().copy ?? 0 }),
      done: () => this.last() === 'give',
      workers: () => [{ mood: this.workerBytes() ? 'glad' : 'idle' }],
    });
  }

  protected async send(how: Handing): Promise<void> {
    if (this.traveling()) return;
    this.traveling.set(true);
    this.workerBytes.set(0);
    if (!this.svc.mainBytes()) {
      this.svc.newBox();
      await new Promise((seen) => setTimeout(seen, REFILL_MS));
    }
    this.open();
    const arrival = this.svc.send(how);
    await this.stage.fly({ from: 'main', text: `${this.mb(BOX_BYTES)} MB` });
    const bytes = await arrival;
    if (bytes) {
      this.workerBytes.set(bytes);
      this.last.set(how);
    }
    this.traveling.set(false);
  }

  /** The worker waits from the start. If its file did not load, another one is tried. */
  private open(): void {
    const example = this.example();
    if (example) this.svc.open(example);
  }

  protected mb(bytes: number): number {
    return bytes / 1024 / 1024;
  }

  protected time(how: Handing): string {
    const ms = this.svc.mainMs()[how];
    return ms === undefined ? '' : formatTime(ms);
  }
}
