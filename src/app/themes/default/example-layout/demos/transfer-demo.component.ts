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
  Handing,
  photoMb,
  ThingId,
  TransferDemoService,
} from '../../../../core/services/transfer-demo.service';
import { formatTime } from '../../../../core/utils/format-time';
import { DefaultButton } from '../../primitives/default-button.component';
import { LessonBar } from '../lesson-bar.component';
import { transferLine } from '../lesson-lines';
import { LessonStage } from '../lesson-stage.service';
import { Act } from './transfer-picture.component';
import { Brush, TransferTable } from './transfer-table.component';
import { handed, nextOf, returned, Thing, THINGS, What, whatOf } from './transfer-things.logic';

/** What went one way the last time, and how long it kept main busy. */
interface Went {
  what: string;
  ms: number;
}

const NAMES: Record<What, string> = {
  heap: 'sueltas',
  box: 'en una caja',
  photo: 'una foto',
  portrait: 'una foto',
};
/** The bars never show less than what is felt: next to it, giving is nothing. */
const FELT_MS = 100;
/** What it takes to see each thing happen (`transfer-table`, `transfer-picture`). */
const TRIP_MS = 450;
const REFUSED_MS = 600;
const PACK_MS = 900;
const PAINT_MS = 800;
/** Main looks for the photo he gave. */
const MISS_MS = 1300;

/** Lesson 07: thousands of loose things and two photos go to the worker, copied or given. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-transfer-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton, LessonBar, TransferTable],
  template: `
    @if (error(); as error) {
      <p class="pp-callout e-foot e-danger" role="alert">El worker falló: {{ error }}</p>
    }
    <default-transfer-table
      [things]="things()"
      [picked]="picked()"
      [busy]="busy()"
      [act]="act()"
      [brush]="brush()"
      [painted]="painted()"
      [canRestart]="canRestart()"
      (pick)="picked.set($event)"
      (again)="restart()"
    />
    <div class="e-runs">
      @for (how of ways; track how) {
        <default-button variant="main" [disabled]="busy() || !thing()" (pressed)="hand(how)">{{
          nameOf(how)
        }}</default-button>
        <default-lesson-bar [value]="went()[how]?.ms ?? null" [full]="longest()" [text]="time(how)">
          <span class="t-what" [class.is-beside]="isShort(how)">{{ went()[how]?.what }}</span>
        </default-lesson-bar>
      }
    </div>
  `,
  styles: `
    @use '../small' as *;

    /* As wide as its longest name: the bars do not move when it changes. */
    default-button {
      min-width: 7.75em;
    }
    default-lesson-bar {
      --bar: var(--pp-peach-2);
      --bar-tall: var(--e-tall);
      --bar-text: 4.4em;
    }
    .t-what {
      position: absolute;
      inset: 0 0.7em;
      display: flex;
      align-items: center;
      font-size: var(--fs-label);

      /* Out of a bar that has no room for it. */
      &.is-beside {
        justify-content: flex-end;
      }
    }
    @include lying {
      :host {
        --side: clamp(160px, 34cqw, 210px);
      }
      default-lesson-bar {
        --bar-tall: 28px;
        --bar-text: 4.3em;
      }
    }
    @include small {
      .t-what {
        inset: 0 0.25em;
        white-space: nowrap;
      }
    }
  `,
})
export class TransferDemo {
  private readonly svc = inject(TransferDemoService);
  private readonly example = inject(ExampleLayoutController).example;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly stage = inject(LessonStage);
  private gone = false;

  protected readonly ways: Handing[] = ['copy', 'give'];
  protected readonly error = this.svc.error;
  protected readonly things = signal(THINGS);
  protected readonly picked = signal<ThingId | null>('heap');
  protected readonly thing = computed(() => this.things().find(({ id }) => id === this.picked()));
  /** Something is on its way: one thing at a time. */
  protected readonly busy = signal(false);
  protected readonly act = signal<Act>(null);
  protected readonly brush = signal<Brush>('rest');
  /** Main painted a moustache on his. */
  protected readonly painted = signal(false);
  protected readonly canRestart = computed(() =>
    this.things().some(({ mine, theirs }) => !mine || theirs),
  );
  protected readonly went = signal<Partial<Record<Handing, Went>>>({});
  protected readonly longest = signal(FELT_MS);
  private readonly last = signal<Parameters<typeof transferLine>[0]['last']>(null);
  /** The worker just got something. */
  private readonly glad = signal(false);
  private readonly all = computed(() => !this.busy() && this.things().every(({ sent }) => sent));

  constructor() {
    this.open();
    this.svc.gather();
    inject(DestroyRef).onDestroy(() => {
      this.gone = true;
      this.stage.flying.set(false);
      this.svc.reset();
    });
    const mb = photoMb(this.svc.device().isPhone);
    this.stage.play({
      line: () =>
        transferLine({
          copying: this.svc.copying(),
          last: this.last(),
          copyMs: this.went().copy?.ms ?? 0,
          photoMb: mb,
          all: this.all(),
          spare: this.things().some(({ mine, needed }) => mine && !needed),
        }),
      done: () => this.all(),
      stuck: () => this.svc.copying(),
      hands: 'heap',
      workers: () => [{ mood: this.glad() ? 'glad' : 'idle' }],
    });
  }

  protected async hand(how: Handing): Promise<void> {
    const thing = this.thing();
    if (!thing || this.busy()) return;
    this.busy.set(true);
    this.glad.set(false);
    if (how === 'give' && thing.loose && thing.refused) await this.pack(thing);
    else await this.send(thing, how);
    this.busy.set(false);
  }

  private async pack(thing: Thing): Promise<void> {
    this.svc.pack(thing.id);
    this.update({ ...thing, loose: false });
    await this.show('packing', PACK_MS);
    this.last.set('packed');
  }

  private async send(thing: Thing, how: Handing): Promise<void> {
    this.open();
    const outcome = await this.svc.hand(thing.id, how);
    if (this.gone) return;
    const what = whatOf(thing);
    if (outcome === 'refused') {
      this.update({ ...thing, refused: true });
      this.last.set({ what, how });
      return this.show('refused', REFUSED_MS);
    }
    if (outcome === 'failed') return this.restart();
    this.update(handed(thing, how));
    await this.trip();

    const ms = this.svc.busyMs()[how] ?? 0;
    this.went.update((all) => ({ ...all, [how]: { ms, what: NAMES[what] } }));
    this.longest.update((longest) => Math.max(longest, ms));
    if (!thing.needed) this.last.set({ what, how });
    // Main is done. The worker still has to put the copies of thousands of things together.
    if (!(await this.svc.arrived())) return this.restart();
    this.glad.set(true);
    if (thing.needed) await (this.svc.paint(thing.id) ? this.paint() : this.miss(thing));
    this.picked.set(nextOf(this.things(), thing.id));
  }

  /** On his own photo: the one of the worker stays as it was. */
  private async paint(): Promise<void> {
    this.painted.set(true);
    this.brush.set('paint');
    await this.wait(PAINT_MS);
    this.brush.set('rest');
    this.last.set({ what: 'portrait', how: 'copy' });
  }

  /** He gave the one he wanted to paint, and there is nothing to paint on. It comes back. */
  private async miss(thing: Thing): Promise<void> {
    this.last.set({ what: 'portrait', how: 'give' });
    this.brush.set('miss');
    await new Promise((read) => setTimeout(read, MISS_MS));
    this.brush.set('rest');
    this.glad.set(false);
    if (this.gone) return;
    if (!(await this.svc.takeBack(thing.id))) return this.restart();
    this.update(returned(thing));
    await this.trip();
    this.last.set('back');
  }

  /** Everything is with main again. */
  protected restart(): void {
    if (this.gone) return;
    this.svc.gather();
    this.things.set(THINGS);
    this.picked.set('heap');
    this.went.set({});
    this.longest.set(FELT_MS);
    this.painted.set(false);
    this.glad.set(false);
    this.last.set(null);
  }

  private update(thing: Thing): void {
    this.things.update((all) => all.map((t) => (t.id === thing.id ? thing : t)));
  }
  private async show(act: Act, ms: number): Promise<void> {
    this.act.set(act);
    await this.wait(ms);
    this.act.set(null);
  }
  /** Something crosses the table, and nobody talks: the eyes follow one thing at a time. */
  private async trip(): Promise<void> {
    this.stage.flying.set(!this.still);
    await this.wait(TRIP_MS);
    if (!this.gone) this.stage.flying.set(false);
  }
  private wait(ms: number): Promise<void> {
    return new Promise((done) => setTimeout(done, this.still ? 0 : ms));
  }

  /** The worker waits from the start. If its file did not load, another one is tried. */
  private open(): void {
    const example = this.example();
    if (example) this.svc.open(example);
  }

  protected nameOf(how: Handing): string {
    const thing = this.thing();
    if (!thing?.loose) return how === 'copy' ? 'Copiarla' : 'Darla';
    if (how === 'copy') return 'Copiarlas';
    return thing.refused ? 'Juntarlas' : 'Darlas';
  }
  protected isShort(how: Handing): boolean {
    return (this.went()[how]?.ms ?? 0) < this.longest() / 2;
  }
  protected time(how: Handing): string {
    const went = this.went()[how];
    return went ? formatTime(went.ms) : '';
  }
}
