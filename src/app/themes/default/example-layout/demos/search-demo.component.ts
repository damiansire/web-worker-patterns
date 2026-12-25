import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { Keep } from '../../../../core/domain/search-round';
import { plain } from '../../../../core/domain/workers/search.worker.logic';
import { SearchDemoService, WORD } from '../../../../core/services/search-demo.service';
import { everyFrame } from '../../../../core/utils/every-frame';
import { DefaultButton } from '../../primitives/default-button.component';
import { searchLine } from '../lesson-lines';
import { LessonStage } from '../lesson-stage.service';
import { SearchPicture } from './search-picture.component';
import { SearchStrip } from './search-strip.component';
import { lengthOf, STRIP_MS } from './search-strip.logic';

const WAYS: { keep: Keep; name: string }[] = [
  { keep: 'all', name: 'Una por letra' },
  { keep: 'last', name: 'Solo la última' },
];

/** Lesson 11: a search box that asks for every letter, or that keeps only the last one. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-search-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton, SearchPicture, SearchStrip],
  template: `
    @if (svc.error(); as error) {
      <p class="pp-callout e-foot e-danger" role="alert">El worker falló: {{ error }}</p>
    }
    <div class="q-all">
      <div class="q-page">
        <label class="q-box">
          <svg class="q-glass" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15.5 15.5L21 21M17.5 10.5a7 7 0 1 1-14 0a7 7 0 1 1 14 0Z" />
          </svg>
          <span class="q-field">
            <!-- What is left of the word: whoever wants to type it sees which one it is. -->
            <span class="q-rest" aria-hidden="true"
              ><i>{{ svc.text() }}</i
              >{{ rest() }}</span
            >
            <input
              maxlength="12"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              aria-label="Buscar un dibujo"
              [readonly]="byItself || svc.typing() || svc.full()"
              [value]="svc.text()"
              (input)="type($event)"
              (click)="touch($event)"
            />
          </span>
        </label>
        <div class="q-found" [class.is-yours]="yours()">
          @if (svc.found(); as found) {
            <default-search-picture class="q-picture" [thing]="found.things[0]" />
            <div class="q-list">
              <span class="q-for">{{ found.text }}</span>
              @for (thing of found.things; track $index) {
                <span class="q-thing">{{ thing }}</span>
              } @empty {
                <span class="q-thing">no hay nada</span>
              }
            </div>
          }
        </div>
      </div>
      <div class="q-ways">
        @for (way of ways; track way.keep) {
          <div>
            <default-button variant="main" [disabled]="svc.running()" (pressed)="write(way.keep)">{{
              way.name
            }}</default-button>
            <default-search-strip [round]="svc.rounds()[way.keep]" [full]="full()" [now]="now()" />
          </div>
        }
      </div>
    </div>
  `,
  styles: `
    @use '../small' as *;

    .q-all {
      display: grid;
      gap: 10px;
    }
    .q-page {
      display: grid;
      grid-template-rows: auto 1fr;
      border: 1.5px solid var(--ink);
      border-radius: 0.8em;
      background: #fffdf9;
      overflow: hidden;
    }
    .q-box {
      display: flex;
      align-items: center;
      gap: 0.6em;
      height: 2.7em;
      padding: 0 0.9em;
      border-bottom: 1.5px solid var(--pp-line-strong);
      border-radius: inherit;
      border-end-end-radius: 0;
      border-end-start-radius: 0;
      font-size: var(--fs-talk);
      font-weight: 700;
      line-height: 1;
      cursor: text;
    }
    .q-glass {
      flex: none;
      width: 1.35em;
      fill: none;
      stroke: var(--ink);
      stroke-width: 2.6;
      stroke-linecap: round;
    }
    .q-field {
      position: relative;
      flex: 1;
      min-width: 0;
    }
    .q-rest {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      color: var(--pp-line-strong);
      white-space: pre;
      pointer-events: none;

      i {
        visibility: hidden;
        font-style: normal;
      }
    }
    input {
      position: relative;
      width: 100%;
      height: 2.6em;
      border: 0;
      background: none;
      color: var(--ink);
      font: inherit;
    }
    /* The ring goes around the whole box, not only around where it is typed. */
    .q-box:has(input:focus-visible) {
      box-shadow: inset 0 0 0 2.5px var(--ink);
    }
    .q-box input:focus-visible {
      outline: none;
    }
    .q-found {
      display: flex;
      align-items: center;
      gap: 1em;
      height: 5.8em;
      padding: 0.4em 1em;
    }
    .q-picture {
      flex: none;
      width: 4.8em;
      height: 4.8em;
    }
    .q-list {
      display: grid;
      justify-items: start;
      gap: 0.1em;
      line-height: 1.2;
    }
    /* What the page was looking for when it found this. */
    .q-for {
      padding: 0.15em 0.6em;
      border: 1.5px dashed var(--pp-muted-2);
      border-radius: 0.4em;
      font-weight: 800;
    }
    .is-yours .q-for {
      border: 1.5px solid var(--ink);
      background: var(--pp-gold);
    }
    .q-thing {
      color: var(--ink-muted);
      font-size: var(--fs-label);
    }
    .q-for + .q-thing {
      color: var(--ink);
      font-weight: 700;
    }
    .q-ways {
      display: grid;
      gap: 10px;
      align-content: space-between;

      default-button {
        display: flex;
      }
    }
    /* Next to its button, and both as wide: they are at the same scale. */
    @container e-demo (520px <= width < 760px) {
      .q-ways {
        grid-template-columns: auto minmax(0, 1fr);
        align-items: end;
        column-gap: 16px;

        > div {
          display: contents;
        }
      }
    }
    @container e-demo (min-width: 760px) {
      .q-all {
        grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
        gap: 1.6em;
      }
      .q-found {
        height: auto;
        min-height: 9em;
      }
      .q-picture {
        width: 8em;
        height: 8em;
      }
      .q-ways {
        gap: 16px;

        default-button {
          display: inline-flex;
        }
        default-search-strip {
          margin-top: 4px;
        }
      }
    }
    @include small {
      .q-all {
        gap: 8px;
      }
      .q-box,
      input {
        height: 44px;
      }
      .q-found {
        gap: 0.6em;
        height: 5.3em;
        padding: 0.2em 0.8em;
      }
      .q-picture {
        width: 4.2em;
        height: 4.2em;
      }
    }
    /* Each button next to its strip. */
    @include standing {
      .q-ways {
        gap: 8px;

        > div {
          display: grid;
          grid-template-columns: 7.8em minmax(0, 1fr);
          align-items: end;
          gap: 10px;
        }
      }
    }
    @include lying {
      .q-all {
        grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
        gap: 14px;
      }
      .q-found {
        flex-direction: column;
        justify-content: center;
        height: auto;
        min-height: 8em;
      }
      .q-list {
        justify-items: center;
      }
      .q-ways {
        grid-template-columns: minmax(0, 1fr);
        gap: 6px;

        > div {
          display: block;
        }
      }
    }
  `,
})
export class SearchDemo {
  protected readonly svc = inject(SearchDemoService);
  private readonly example = inject(ExampleLayoutController).example;

  protected readonly ways = WAYS;
  /** On a phone the word types itself: the keyboard would cover everything there is to see. */
  protected readonly byItself = matchMedia('(pointer: coarse)').matches;
  protected readonly now = signal(0);

  protected readonly rest = computed(() => {
    const text = plain(this.svc.text());
    return WORD.startsWith(text) ? WORD.slice(text.length) : '';
  });
  /** What the page shows is for what the box says. */
  protected readonly yours = computed(
    () => this.svc.found()?.text === plain(this.svc.text()) && !this.svc.typing(),
  );
  /** A little more than the longest, so its prize is not cut. */
  protected readonly full = computed(() => {
    const rounds = Object.values(this.svc.rounds()).filter((round) => !!round);
    return Math.max(STRIP_MS, ...rounds.map((round) => lengthOf(round, this.now()) * 1.06));
  });

  constructor() {
    const example = this.example();
    if (example) this.svc.open(example);
    inject(DestroyRef).onDestroy(() => this.svc.reset());

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    effect((onCleanup) => {
      if (!this.svc.running() || still) return;
      this.now.set(0); // and not what the round before left
      onCleanup(everyFrame(() => this.now.set(this.svc.time())));
    });

    const { rounds, keep, running, waiting } = this.svc;
    const over = (way: Keep) => {
      const round = rounds()[way];
      return round && !(running() && keep() === way) ? round : null;
    };
    inject(LessonStage).play({
      line: () =>
        searchLine({
          running: running() ? keep() : null,
          all: over('all'),
          last: over('last'),
        }),
      // One without the other shows nothing: what matters is the difference.
      done: () => over('all') !== null && over('last') !== null,
      keeps: () => (running() && keep() === 'last' ? waiting() : null),
      workers: () => {
        const search = this.svc.searching();
        if (search === null) return [{ mood: over('last') ? 'glad' : 'idle', pile: [] }];
        return [{ mood: 'busy', search, pile: keep() === 'all' ? waiting() : [] }];
      },
    });
  }

  protected write(keep: Keep): void {
    const example = this.example();
    if (example) void this.svc.write(example, keep);
  }

  protected type(event: Event): void {
    const example = this.example();
    const box = event.target as HTMLInputElement;
    if (example) this.svc.typeByHand(example, box.value, event.timeStamp);
  }

  /** Whoever types again starts from the first letter. */
  protected touch({ target }: Event): void {
    if (this.byItself) this.write(this.svc.keep());
    else if (!this.svc.running()) (target as HTMLInputElement).select();
  }
}
