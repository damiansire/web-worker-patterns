import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NEW_ROUND, Round, waitOf } from '../../../../core/domain/search-round';
import { formatTime } from '../../../../core/utils/format-time';
import { SEARCH_MS } from '../../../../core/services/search-demo.service';
import { SearchPicture } from './search-picture.component';
import { blocksOf, keysOf, waitOn } from './search-strip.logic';

/** In percent of the strip: over `ROOM`, the time fits on the line that measures it. */
const ROOM = 30;
/** From here on it does not fit after the prize either: it goes before the letter. */
const LATE = 78;

/**
 * A round of lesson 11, measured: below, what the worker did, one search after the other; above,
 * each letter where it was typed, and from the last one a line up to the answer.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-search-strip',
  host: { role: 'img', '[attr.aria-label]': 'summary()' },
  imports: [SearchPicture],
  template: `
    <div class="s-typed">
      @if (round()) {
        <span class="s-wait" [style.left.%]="wait().left" [style.width.%]="wait().width"></span>
      }
      @for (key of keys(); track $index) {
        <span class="s-key" [class.is-last]="$last" [style.left.%]="key.left">{{ key.key }}</span>
      }
      @if (took(); as ms) {
        <span
          class="s-prize"
          [class.is-short]="wait().width < ROOM"
          [class.is-late]="wait().left + wait().width > LATE"
          [style.left.%]="wait().left"
          [style.width.%]="wait().width"
        >
          <b>{{ time(ms) }}</b>
          <default-search-picture [thing]="prize()" />
        </span>
      }
    </div>
    <div class="s-track">
      @for (block of blocks(); track $index) {
        <span
          class="s-block"
          [class.is-yours]="block.yours"
          [style.left.%]="block.left"
          [style.width.%]="block.width"
          [style.font-size]="fontOf(block.text)"
          >{{ block.text }}</span
        >
      }
    </div>
  `,
  styles: `
    @use '../small' as *;

    :host {
      display: block;
      container: s-strip / inline-size;
      font-size: var(--fs-label);
      font-weight: 800;
      line-height: 1;
    }
    .s-typed {
      position: relative;
      height: 2.1em;
    }
    .s-typed > * {
      position: absolute;
      top: 50%;
    }
    .s-wait {
      border-top: 2px solid var(--ink);
    }
    .s-key {
      transform: translateY(-50%);

      &.is-last {
        margin-left: calc(-0.14em - 1.5px);
        padding: 0.2em 0.14em 0.24em;
        border: 1.5px solid var(--ink);
        border-radius: 0.35em;
        background: var(--pp-gold);
      }
    }
    @container s-strip (min-width: 30em) {
      .s-key.is-last {
        margin-left: calc(-0.32em - 1.5px);
        padding-inline: 0.32em;
      }
    }
    /* What was wanted, where it came, and how long it took. */
    .s-prize {
      display: grid;
      place-content: center;
      height: 0;

      b {
        padding: 0 0.4em;
        background: var(--pp-well);
        font-size: 1.25em;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      default-search-picture {
        position: absolute;
        top: 0;
        left: 100%;
        width: 2.5em;
        height: 2.5em;
        transform: translate(-50%, -56%);
        animation: s-prize 0.3s cubic-bezier(0.3, 1.8, 0.5, 1);
      }
      &.is-short b {
        position: absolute;
        top: 0;
        left: 100%;
        padding-left: 1.2em;
        transform: translateY(-50%);
      }
      &.is-short.is-late b {
        right: 100%;
        left: auto;
        margin-right: 0.35em;
        padding: 0 0.2em;
      }
    }
    @keyframes s-prize {
      from {
        transform: translate(-50%, -56%) scale(0.4);
      }
    }
    .s-track {
      position: relative;
      height: 2.4em;
      border: 1.5px solid var(--pp-ink-2);
      border-radius: 0.4em;
      background: #fffdf9;
      overflow: hidden;
    }
    .s-block {
      position: absolute;
      inset-block: 0;
      display: grid;
      place-items: center;
      overflow: hidden;
      border-right: 1.5px solid var(--pp-ink-2);
      background: var(--pp-violet-2);

      &.is-yours {
        background: var(--pp-gold);
      }
    }
    @include lying {
      .s-typed,
      .s-track {
        height: 1.85em;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      default-search-picture {
        animation: none;
      }
    }
  `,
})
export class SearchStrip {
  readonly round = input<Round | undefined>();
  /** What fits from side to side, in ms: the same for every strip. */
  readonly full = input.required<number>();
  /** Now, in ms from the first letter. */
  readonly now = input(0);

  protected readonly ROOM = ROOM;
  protected readonly LATE = LATE;
  protected readonly time = formatTime;
  private readonly shown = computed(() => this.round() ?? NEW_ROUND);
  protected readonly keys = computed(() => keysOf(this.shown(), this.full()));
  protected readonly blocks = computed(() => blocksOf(this.shown(), this.now(), this.full()));
  protected readonly wait = computed(() => waitOn(this.shown(), this.now(), this.full()));
  protected readonly took = computed(() => waitOf(this.shown()));
  protected readonly prize = computed(() => this.shown().done.at(-1)?.things[0]);
  /** What is written on a search fits in what a search takes. */
  protected fontOf(text: string): string {
    return `min(1em, ${(((SEARCH_MS / this.full()) * 100) / (0.66 * text.length)).toFixed(2)}cqi)`;
  }
  protected readonly summary = computed(() => {
    const ms = this.took();
    if (ms === null) return 'Todavía no hay nada medido';
    const texts = this.shown().done.map(({ text }) => text);
    return `El worker buscó ${texts.join(', ')}. Desde tu última letra esperaste ${formatTime(ms)}`;
  });
}
