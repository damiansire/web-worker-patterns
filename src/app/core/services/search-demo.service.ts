import { computed, Injectable, signal } from '@angular/core';
import { WorkerExample } from '../domain/examples/example.model';
import { finish, Keep, NEW_ROUND, Round, typeIn, Typed } from '../domain/search-round';
import { plain } from '../domain/workers/search.worker.logic';
import { WorkerHost } from '../domain/workers/worker-host';

/** What a search takes, more or less: the list is as long as this device needs. */
export const SEARCH_MS = 520;
/** The pace of somebody who types without hurry. */
const LETTER_MS = 150;
export const WORD = 'naranja';
const TYPED: readonly Typed[] = Array.from(WORD, (_, i) => ({
  text: WORD.slice(0, i + 1),
  at: i * LETTER_MS,
}));
/** With this many in the line, no more letters are taken: nobody waits for ever. */
const MOST_WAITING = 11;
/** Whoever stops for less than this in the middle of a word is still typing it. */
const PAUSE_MS = 2000;

/**
 * The search box of lesson 11. Each letter asks the worker for a search, and a search takes longer
 * than a letter. Main can send them all: they pile up in the line of the worker, from where they
 * cannot be taken out. Or it can keep only the newest until the worker is free. The searches are
 * real, and so are their times: nothing is drawn by decree.
 */
@Injectable({ providedIn: 'root' })
export class SearchDemoService {
  /** Injectable, so the tests do not depend on the machine. */
  clock: () => number = () => performance.now();
  pause: (ms: number) => Promise<void> = (ms) => new Promise((done) => setTimeout(done, ms));

  private readonly host = new WorkerHost();
  /** When the first letter of the round was typed. */
  private start = 0;
  private visit = 0;
  /** What types itself: the word, or what somebody typed by hand. */
  private toType: readonly Typed[] = TYPED;
  /** What was typed in the rounds on screen: only the same, at the same pace, can be compared. */
  private shown: readonly Typed[] = TYPED;

  /** What the box says. */
  readonly text = signal('');
  readonly keep = signal<Keep>('all');
  readonly rounds = signal<Partial<Record<Keep, Round>>>({});
  readonly error = signal<string | null>(null);
  /** The word is typing itself. */
  readonly typing = signal(false);

  private readonly round = computed(() => this.rounds()[this.keep()] ?? NEW_ROUND);
  /** What the worker is looking for right now. */
  readonly searching = computed(() => this.round().doing);
  /** What comes after it. */
  readonly waiting = computed(() => this.round().waiting);
  readonly running = computed(() => this.typing() || this.searching() !== null);
  readonly full = computed(() => this.waiting().length >= MOST_WAITING);
  /** What the page shows: the last answer that came, wanted or not. */
  readonly found = computed(() => {
    const { done, doing } = this.round();
    return doing !== null || this.text().trim() ? (done.at(-1) ?? null) : null;
  });

  /** Now, in ms from the first letter. */
  time(): number {
    return this.clock() - this.start;
  }

  /** Before anybody types, the worker finds out how long its list has to be. */
  open(example: WorkerExample): void {
    if (this.host.isOpen) return;
    this.host.open(example, {
      onMessage: (data) => this.receive((data as { things: string[] }).things),
      onError: (message) => this.fail(message),
    });
    this.host.post({ command: 'prepare', ms: SEARCH_MS });
  }

  /** The word types itself. If somebody typed one by hand, that one, and at the same pace. */
  async write(example: WorkerExample, keep: Keep): Promise<void> {
    if (this.running()) return;
    this.open(example);
    this.error.set(null);
    this.keep.set(keep);
    this.save(undefined);
    if (this.shown !== this.toType) this.rounds.set({});
    this.shown = this.toType;
    this.text.set('');
    this.typing.set(true);
    const visit = this.visit;
    const start = (this.start = this.clock());
    for (const { text, at } of this.toType) {
      await this.pause(Math.max(0, start + at - this.clock()));
      if (visit !== this.visit) return;
      this.type(text, this.clock());
    }
    this.typing.set(false);
  }

  /** Somebody typed in the box. `at`: the time of their key. */
  typeByHand(example: WorkerExample, text: string, at: number): void {
    if (this.typing() || this.full()) return;
    this.open(example);
    this.error.set(null);
    if (!this.isSameWord(text, at)) this.rounds.set({});
    this.type(text, at);
    const { typed } = this.round();
    this.shown = typed;
    const pace = typed.at(-1)!.at / (typed.length - 1);
    // So slow that nothing piles up, or only a letter or two: there is nothing to compare.
    this.toType = typed.length > 2 && pace < SEARCH_MS * 0.7 ? typed : TYPED;
  }

  reset(): void {
    this.leave();
    this.toType = this.shown = TYPED;
    this.text.set('');
    this.keep.set('all');
    this.rounds.set({});
    this.error.set(null);
  }

  private type(text: string, at: number): void {
    const before = this.round();
    if (!before.typed.length) this.start = at;
    const wanted = plain(text);
    this.text.set(text);
    this.save(typeIn(before, wanted, at - this.start, this.keep()));
    // Keeping them all, the line is the one of the worker itself. Keeping the last, it is ours.
    if (wanted && (before.doing === null || this.keep() === 'all')) this.search(wanted);
  }

  private receive(things: readonly string[]): void {
    const round = finish(this.round(), things, this.time());
    this.save(round);
    if (round.doing !== null && this.keep() === 'last') this.search(round.doing);
  }

  private search(text: string): void {
    this.host.post({ command: 'search', text });
  }

  private isSameWord(text: string, at: number): boolean {
    const { typed, done, doing } = this.round();
    if (doing !== null) return true;
    const last = typed.at(-1)?.text;
    const idle = at - this.start - (done.at(-1)?.to ?? 0);
    return !!last && plain(text).startsWith(last) && idle < PAUSE_MS;
  }

  private fail(message: string): void {
    this.leave();
    this.save(undefined);
    this.error.set(message);
  }

  /** The worker goes with everything it had in its line, and the word stops typing itself. */
  private leave(): void {
    this.visit++;
    this.host.close();
    this.typing.set(false);
  }

  private save(round: Round | undefined): void {
    this.rounds.update((rounds) => ({ ...rounds, [this.keep()]: round }));
  }
}
