import {
  ChangeDetectionStrategy,
  Component,
  computed,
  Directive,
  effect,
  ElementRef,
  HostAttributeToken,
  inject,
  input,
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { printsOf } from '../story/photo/photo.print';
import { Actor, actorDrawing } from './lesson-cast.art';
import { LessonCarton } from './lesson-carton.directive';
import { bubbleLetters, inLines } from './lesson-lines';
import { fontFor, LessonPapers } from './lesson-papers.component';
import { Flight, LessonStage } from './lesson-stage.service';

/** Draws a character of the levels inside an `<svg>`: `<svg eActor="main">`. */
@Directive({ selector: 'svg[eActor]' })
export class LessonActor {
  /** What its badge says instead of its name. */
  readonly badge = input<string | null>(null);
  /** What it is looking for: its box says that, instead of having the photo of the lesson. */
  readonly search = input<string | null>(null);

  constructor() {
    const svg = inject<ElementRef<SVGSVGElement>>(ElementRef).nativeElement;
    svg.innerHTML = actorDrawing(inject(new HostAttributeToken('eActor')) as Actor);
    const label = svg.querySelector('.jh-badge-text')!;
    const name = label.textContent;
    effect(() => {
      label.textContent = this.badge() ?? name;
    });
    const stage = inject(LessonStage);
    const print = svg.querySelector('.e-box-photo image')!;
    effect(() => {
      const photo = stage.photo();
      if (photo) print.setAttribute('href', printsOf(photo).old);
    });
    const what = svg.querySelector<SVGTextElement>('.e-box-search')!;
    effect(() => {
      const text = this.search();
      svg.classList.toggle('is-searching', text !== null);
      what.textContent = text;
      what.style.fontSize = `${fontFor(text ?? '', 30, 124)}px`;
    });
  }
}

/** Long enough to be followed with the eyes, short enough not to make anybody wait. */
const FLIGHT_MS = 620;
/** Going down behind the demo, and the next one coming up: each. */
const SWAP_MS = 420;
/** The workers that fit on the edge; the rest, in a number. */
const SHOWN = 4;
/** Helmets of different colors, to tell the workers apart (`lesson-cast.component.scss`). */
const HATS = 4;
/** Which one the worker number `n` wears. */
export const hatOf = (n: number | null | undefined) => (n ? ((n - 1) % HATS) + 1 : null);
/** How much of a message fits in the envelope. */
const LETTER_MAX = 9;

/**
 * The edge of a lesson: main sitting on the demo, the workers next to him, and only one of
 * them talking. It draws what the demo tells the stage (`LessonStage`). The styles of the
 * characters are the ones of the levels, so it is not encapsulated.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  selector: 'default-lesson-cast',
  host: { '(click)': 'touched($event)' },
  imports: [LessonActor, LessonCarton, LessonPapers],
  template: `
    <div
      class="jh e-ledge"
      [attr.data-who]="stage.line()?.who"
      [class.is-flying]="stage.flying()"
      [class.is-crowded]="stage.crowded()"
    >
      <svg
        #mainSvg
        eActor="main"
        class="e-actor e-main"
        viewBox="-132 -254 264 302"
        aria-hidden="true"
        [attr.data-mood]="mood()"
        [attr.data-holds]="stage.stuck() ? stage.hands() : null"
        [class.is-keeping]="stage.keeps()"
        [class.is-sorry]="stage.line()?.sorry"
      >
        <g ePapers [papers]="stage.keeps() ?? []" />
      </svg>
      <div class="e-says">
        @if (stage.line(); as line) {
          <div
            class="pp-bubble e-bubble"
            [class.pp-bubble--violet]="line.who === 'worker'"
            [style.--letters]="bubbleLetters(line.text)"
          >
            <svg class="pp-bubble-tail e-tail" viewBox="0 0 80 40" aria-hidden="true">
              <path d="M0 4L76 24L0 34" />
            </svg>
            <p class="e-line" aria-live="polite">
              <span class="e-sr">{{ line.who === 'main' ? 'Main dice:' : 'El worker dice:' }}</span>
              {{ inLines(line.text) }}
            </p>
          </div>
        }
      </div>
      <div #crew class="e-crew" [style.--crew]="Math.min(stage.workers().length, SHOWN)">
        @for (w of stage.workers().slice(0, SHOWN); track $index) {
          <svg
            eActor="worker"
            class="e-actor e-worker"
            viewBox="-84 -192 168 200"
            aria-hidden="true"
            [badge]="w.n ? '' + w.n : null"
            [search]="w.search ?? null"
            [attr.data-mood]="w.mood"
            [attr.data-hat]="hatOf(w.n)"
            [class.has-brush]="w.brush"
            [attr.data-holds]="w.holds"
            [attr.data-n]="stage.touch() ? (w.n ?? 1) : null"
          >
            @if (w.pile; as pile) {
              <g ePapers [papers]="pile" />
            }
          </svg>
        }
        @if (stage.workers().length > SHOWN) {
          <span class="e-rest">y {{ stage.workers().length - SHOWN }} más</span>
        }
      </div>
      <div #letter class="e-letter" aria-hidden="true">
        @if (parcel(); as inside) {
          <svg
            eCarton
            [open]="true"
            [heavy]="inside === 'heavy'"
            [gone]="inside === 'heavy' ? null : inside"
          ></svg>
        } @else {
          <svg class="e-envelope" viewBox="0 0 120 84">
            <rect x="3" y="3" width="114" height="78" rx="9" />
            <path d="M6 8L60 46L114 8" />
          </svg>
          <span>{{ letterText() }}</span>
        }
      </div>
    </div>
  `,
  styleUrls: ['../story/scene/scene.scss', './lesson-cast.component.scss'],
})
export class LessonCast {
  protected readonly stage = inject(LessonStage);
  private readonly mainSvg = viewChild.required<ElementRef<SVGSVGElement>>('mainSvg');
  private readonly crew = viewChild.required<ElementRef<HTMLElement>>('crew');
  private readonly letter = viewChild.required<ElementRef<HTMLElement>>('letter');
  protected readonly Math = Math;
  protected readonly SHOWN = SHOWN;
  protected readonly hatOf = hatOf;
  protected readonly letterText = signal('');
  /** What is in the air is not a letter but a carton, with this inside. */
  protected readonly parcel = signal<'heavy' | 'broken' | 'endless' | null>(null);
  protected readonly inLines = inLines;
  protected readonly bubbleLetters = bubbleLetters;

  /** Busy goes first: with main stuck there is no other frame to correct it. */
  protected readonly mood = computed(() => {
    if (this.stage.stuck()) return 'busy';
    if (this.stage.line()?.who === 'main') return 'asking';
    return this.stage.accomplished() ? 'glad' : 'idle';
  });

  constructor() {
    this.stage.useMoves({ fly: (flight) => this.fly(flight), swap: (change) => this.swap(change) });
  }

  protected touched({ target }: Event): void {
    const n = (target as Element).closest('[data-n]')?.getAttribute('data-n');
    if (n) this.stage.touch()?.(Number(n));
  }

  /** What is sent goes in an arc, from one hand to the other. */
  private async fly(flight: Flight): Promise<void> {
    const { from } = flight;
    const letter = this.letter().nativeElement;
    if (!letter.animate || isCalm()) return;
    if ('carton' in flight) {
      this.parcel.set(flight.carton);
    } else {
      const { text } = flight;
      this.parcel.set(null);
      this.letterText.set(text.length > LETTER_MAX ? text.slice(0, LETTER_MAX - 1) + '…' : text);
    }

    const mainHand = this.mainSvg().nativeElement.querySelector('.jh-main-arm-r circle')!;
    const workerHand = this.crew().nativeElement.querySelector('.jh-worker-arm-l circle')!;
    const box = letter.offsetParent!.getBoundingClientRect();
    const at = (hand: Element) => {
      const r = hand.getBoundingClientRect();
      return { x: r.x + r.width / 2 - box.x, y: r.y + r.height / 2 - box.y };
    };
    const [a, b] =
      from === 'main' ? [at(mainHand), at(workerHand)] : [at(workerHand), at(mainHand)];
    const peak = { x: (a.x + b.x) / 2, y: Math.max(0, Math.min(a.y, b.y) - letter.offsetHeight) };
    const tilt = from === 'main' ? 7 : -7;
    const pose = (p: { x: number; y: number }, scale: number, turn: number) =>
      `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) rotate(${turn}deg) scale(${scale})`;
    await letter
      .animate(
        [
          { transform: pose(a, 0.35, 0), opacity: 1, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
          { transform: pose(peak, 1, tilt), opacity: 1, offset: 0.4 },
          {
            transform: pose(peak, 1, tilt),
            opacity: 1,
            offset: 0.62,
            easing: 'cubic-bezier(0.6, 0, 0.8, 0.3)',
          },
          { transform: pose(b, 0.35, 0), opacity: 1 },
        ],
        { duration: FLIGHT_MS },
      )
      .finished.catch(() => undefined); // cancelled: the lesson was left halfway
  }

  /** It hops and goes down behind the demo; the next one comes up in the same place. */
  private async swap(change: () => void): Promise<void> {
    const crew = this.crew().nativeElement;
    const worker = crew.querySelector('.e-worker');
    if (!worker?.animate || isCalm()) return change();
    const { height } = worker.getBoundingClientRect();
    const at = (y: number) => `translateY(${y * height}px)`;
    // Its feet go a little over the edge: it is only cut there once it is in the air.
    const cut = (below: number) => `inset(${-height}px ${-height}px ${-below * height}px)`;
    const move = (steps: Keyframe[], clip: Keyframe[]) => {
      const timing = { duration: SWAP_MS, fill: 'both' as const };
      const all = [worker.animate(steps, timing), crew.animate(clip, timing)];
      return Promise.all(all.map(({ finished }) => finished))
        .catch(() => undefined) // cancelled: the lesson was left halfway
        .then(() => () => all.forEach((animation) => animation.cancel()));
    };
    const away = await move(
      [
        { transform: 'none', easing: 'ease-out' },
        { transform: at(-0.08), offset: 0.3, easing: 'ease-in' },
        { transform: at(1.1) },
      ],
      [{ clipPath: cut(0.1) }, { clipPath: cut(0), offset: 0.25 }, { clipPath: cut(0) }],
    );
    change();
    await new Promise((painted) => requestAnimationFrame(painted));
    const here = await move(
      [
        { transform: at(1.1), easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
        { transform: at(-0.08), offset: 0.7, easing: 'ease-in' },
        { transform: 'none' },
      ],
      [{ clipPath: cut(0) }, { clipPath: cut(0), offset: 0.75 }, { clipPath: cut(0.1) }],
    );
    away();
    here();
  }
}

const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
