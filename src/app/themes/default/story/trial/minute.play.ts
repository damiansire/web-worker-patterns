import { computed, signal } from '@angular/core';
import type { Picture } from '../../../../core/domain/workers/photo.pictures';
import { createPace } from '../story.pace';
import type { Blocked } from './blocker';
import {
  BLANK,
  Card,
  donePage,
  NewCard,
  PageView,
  PHOTOS,
  PILE,
  ROOM,
  TAPS,
  tapsBefore,
  Touch,
  visitAt,
  WARM_UP,
} from './minute.desk';
import type { At } from './minute.layout';
import * as words from './minute.words';

/** Until `main` shows up, whoever does the cards is the player. */
export type Phase = 'small' | 'huge' | 'pile' | 'helped' | 'main' | 'dare' | 'stuck' | 'over';

/** What is seen. Each promise resolves when it was seen, so that the story doesn't run ahead. */
export interface MinuteScene {
  reset(): void;
  /** Whoever visits the page goes there and touches it. */
  visit(touch: Touch | { kind: 'huge' }): Promise<void>;
  /** A card comes out of the page, or of `from`, and goes to the end of the row. */
  drop(card: Card, from?: At): void;
  /** Resolves when it is in the hands of the player. */
  held(card: Card): Promise<void>;
  /** A tap on the huge one, the number `n`. */
  pat(card: Card, n: number): void;
  /** Done: it goes to the page. Resolves when it gets there. */
  send(card: Card): Promise<void>;
  /** It wasn't its turn. */
  refuse(card: Card): void;
  /** The violet hand takes it out of the desk. */
  takeAway(card: Card): Promise<void>;
  /** The violet hand leaves it at the end of the row. */
  bring(card: Card): Promise<void>;
  /** The desk goes away, and main shows up with a box hanging over him. */
  reveal(): Promise<void>;
  /** Main sees to a touch on the page. */
  attend(from: At): void;
  /** The box falls on him, and everything is still. */
  onMain(): Promise<void>;
  /** He is done with it. */
  offMain(): Promise<void>;
  /** His thread is seen, and the one of the violet hand, that comes back to show it. */
  showThreads(): void;
}

/** Who really works. */
export interface MinuteHands {
  fix(picture: Picture): Promise<void>;
  block(picture: Picture): Promise<Blocked>;
}

/** Between two touches of whoever visits, so that they are told apart. */
const BREATH_MS = 260;
/** If the player leaves the huge one alone, the row grows anyway. */
const IMPATIENT_MS = 1500;
/** The second photo is seen on the page before the desk goes away. */
const SEEN_MS = 1100;
/** What the player adds to the desk at the end is waited for this long. */
const PATIENCE_MS = 5000;
/** A hand that takes longer than this between two taps does two strips with each one. */
const SLOW_MS = 1000;

/**
 * The story of "Un minuto": the player does what main does all day. No clock pushes anyone: the
 * next card comes when the one before is done, and the only thing that goes on by itself is the
 * row, while the player has something huge in their hands.
 */
export class MinutePlay {
  readonly phase = signal<Phase>('small');
  /** The first one is in the hands of the player; the others wait in a row. */
  readonly cards = signal<readonly Card[]>([]);
  readonly page = signal<PageView>(BLANK);
  /** Whoever attends the page has something huge: it doesn't answer. */
  readonly stuck = signal(false);
  /** How many strips of the huge one are already fixed. */
  readonly taps = signal(0);
  private lastPat = -Infinity;
  /** A few words next to the card. */
  readonly note = signal('');
  /** What main says. */
  readonly line = signal('');
  /** The violet hand asks for it. */
  readonly asking = signal(false);
  readonly withMain = computed(() => ['main', 'dare', 'stuck', 'over'].includes(this.phase()));
  /** The button of the next photo is of some use. The last one waits for main. */
  readonly offers = computed(() => {
    const { asked, fixed } = this.page();
    if (this.withMain()) return this.phase() === 'dare';
    return !asked && fixed < PHOTOS.length - 1;
  });

  private pace = createPace();
  /** Each time it starts is a life: what was left of the one before doesn't go on. */
  private life = 0;
  private lastId = 0;
  /** How many touches the visitor made. */
  private came = 0;
  /** Somebody asked for it, and it isn't in the hands of the player yet. */
  private huge: Card | null = null;
  /** The note that was there before one was touched out of turn. */
  private before = '';
  /** What waits for something to be true. */
  private waiting = new Set<{ test: () => boolean; done: () => void }>();
  /** The cards reach the page in the order they were done. */
  private landing = Promise.resolve();
  private dropped: (() => void) | null = null;

  constructor(
    private readonly scene: MinuteScene,
    private readonly hands: MinuteHands,
  ) {}

  async start(): Promise<void> {
    this.stop();
    const { life } = this;
    const gone = () => life !== this.life;
    this.pace = createPace();
    this.waiting = new Set();
    this.landing = Promise.resolve();
    this.came = 0;
    this.huge = this.dropped = null;
    this.cards.set([]);
    this.page.set(BLANK);
    this.stuck.set(false);
    this.asking.set(false);
    this.taps.set(0);
    this.line.set('');
    this.phase.set('small');
    this.scene.reset();
    this.note.set(words.START);

    // One at a time: the next one comes when the player is done.
    while (this.came < WARM_UP && !this.huge) {
      await this.visitorTouches();
      await this.until(this.nothingLeft);
      if (gone()) return;
      if (this.came < WARM_UP) this.note.set(this.came === 1 ? words.IT_CHANGED : '');
      await this.pace.wait(BREATH_MS);
      if (gone()) return;
    }
    await this.byHand(await this.hugeOne(gone), gone);
    if (gone()) return;
    await this.pace.wait(BREATH_MS * 2);
    if (gone()) return;
    await this.withHelp(gone);
    if (gone()) return;
    // The player may still be touching the page: main lets them finish, up to a point.
    await Promise.race([this.until(() => !this.cards().length), this.pace.wait(PATIENCE_MS)]);
    await this.landing;
    await this.pace.wait(SEEN_MS);
    if (gone()) return;
    await this.meetMain(gone);
  }

  stop(): void {
    this.life++;
    this.pace.stop();
  }

  // ── What the player does ──
  tap(id: number): void {
    const [first] = this.cards();
    const card = this.cards().find((c) => c.id === id);
    if (!card) return;
    if (card !== first) {
      this.scene.refuse(card);
      if (this.note() !== words.NOT_YET) this.before = this.note();
      this.note.set(words.NOT_YET);
      return;
    }
    if (this.note() === words.NOT_YET) this.note.set(this.before);
    if (card.kind === 'huge') {
      if (!this.stuck()) return; // still falling, or the violet hand is coming for it
      this.pat(card);
      if (this.taps() < TAPS) return;
    }
    const sent = this.scene.send(card);
    this.cards.update(([, ...others]) => others);
    const { life } = this;
    this.landing = this.landing
      .then(() => sent)
      .then(() => {
        if (life === this.life) this.page.update((page) => donePage(page, card));
      });
    this.check();
  }

  /** The player also touches the page: it falls on the desk as anything else. */
  touch(touch: Touch, from: At): void {
    if (this.withMain()) {
      this.scene.attend(from);
      this.page.update((page) => donePage(page, touch));
    } else if (this.cards().length < ROOM) {
      this.scene.drop(this.add(touch, true), from);
    }
  }

  /** The button of the next photo, pressed by the player. */
  press(from: At): void {
    if (!this.offers()) this.touch({ kind: 'poke' }, from);
    else if (this.withMain()) this.drop();
    else this.ask();
  }

  /** The box, on main. */
  drop(): void {
    this.dropped?.();
  }

  // ── The story ──
  /** Another strip, or two. What the notes say follows them: nobody has to read them in time. */
  private pat(card: Card): void {
    const now = performance.now();
    const before = this.taps();
    const slow = before > 0 && now - this.lastPat > SLOW_MS;
    const n = Math.min(TAPS, before + (slow ? 2 : 1));
    this.lastPat = now;
    this.taps.set(n);
    this.scene.pat(card, n);
    if (before < 4 && n >= 4) this.note.set(words.IT_GROWS);
    if (before < 9 && n >= 9) this.note.set(words.NO_ANSWER);
  }

  private async visitorTouches(): Promise<void> {
    const { life } = this;
    const touch = visitAt(this.came++);
    await this.scene.visit(touch);
    if (life === this.life) this.scene.drop(this.add(touch));
  }

  private ask(): void {
    this.page.update((page) => ({ ...page, asked: true }));
    this.taps.set(0);
    this.huge = this.add({ kind: 'huge', picture: this.nextPhoto() });
    this.scene.drop(this.huge);
    this.check();
  }

  /** A huge one gets to the hands of the player. If they didn't ask for it, the visitor does. */
  private async hugeOne(gone: () => boolean, note = ''): Promise<Card> {
    if (!this.huge) {
      await this.scene.visit({ kind: 'huge' });
      if (gone()) return never();
      if (!this.huge) this.ask();
    }
    const huge = this.huge!;
    this.note.set(note);
    await this.until(() => this.cards()[0] === huge);
    this.huge = null;
    await this.scene.held(huge);
    return gone() ? never() : huge;
  }

  /** The player fixes it, tap by tap, and the row grows meanwhile. */
  private async byHand(huge: Card, gone: () => boolean, note = words.HUGE): Promise<void> {
    this.phase.set('huge');
    this.stuck.set(true);
    this.note.set(note);
    const crowd = this.crowd(gone);
    await this.until(() => !this.cards().includes(huge));
    if (gone()) return;
    this.stuck.set(false);
    this.phase.set('pile');
    this.note.set(words.ONE_BY_ONE);
    await crowd;
    await this.until(this.nothingLeft);
  }

  private async crowd(gone: () => boolean): Promise<void> {
    for (let n = 0; n < PILE; n++) {
      await Promise.race([
        this.until(() => this.taps() >= tapsBefore(n)),
        this.pace.wait(IMPATIENT_MS),
      ]);
      if (gone() || !this.stuck()) return;
      await this.visitorTouches();
    }
  }

  /** The violet hand fixes it, and the player goes on with the small ones. */
  private async withHelp(gone: () => boolean): Promise<void> {
    this.note.set('');
    const huge = await this.hugeOne(gone, words.ANOTHER);
    this.phase.set('helped');
    this.note.set('');
    this.asking.set(true);
    await this.scene.takeAway(huge);
    if (gone()) return;
    this.asking.set(false);
    this.cards.update((cards) => cards.filter((card) => card !== huge));
    this.note.set(words.TAKEN);
    this.check();

    const picture = this.nextPhoto();
    let fixed: boolean | undefined;
    const back = this.hands.fix(picture).then(
      () => {
        fixed = true;
        return gone() ? undefined : this.answered(picture);
      },
      () => {
        fixed = false;
      },
    );
    while (fixed === undefined) {
      await this.visitorTouches();
      await this.until(this.nothingLeft);
      if (gone()) return;
      await this.pace.wait(BREATH_MS);
      if (gone()) return;
    }
    await back;
    await this.until(this.nothingLeft);
    if (gone() || fixed) return;
    // It never came back: whoever is left has to do it.
    this.taps.set(0);
    const again = this.add({ kind: 'huge', picture });
    this.scene.drop(again);
    await this.scene.held(again);
    if (!gone()) await this.byHand(again, gone, words.IT_BROKE);
  }

  private async answered(picture: Picture): Promise<void> {
    const card = this.add({ kind: 'answer', picture });
    this.note.set(words.IT_IS_BACK);
    await this.scene.bring(card);
    await this.until(() => this.cards()[0] === card || !this.cards().includes(card));
    if (this.cards()[0] === card) this.note.set(words.PUT_IT);
  }

  private async meetMain(gone: () => boolean): Promise<void> {
    this.note.set('');
    this.cards.set([]);
    this.phase.set('main');
    await this.scene.reveal();
    if (gone()) return;
    this.line.set(words.ALL_DAY);
    await this.pace.read(words.ALL_DAY);
    if (gone()) return;
    this.line.set(words.DARE);
    this.phase.set('dare');
    await new Promise<void>((done) => (this.dropped = done));
    if (gone()) return;
    this.phase.set('main');
    this.line.set('');
    const picture = this.nextPhoto();
    this.page.update((page) => ({ ...page, asked: true }));
    await this.scene.onMain();
    if (gone()) return;
    this.stuck.set(true);
    this.phase.set('stuck');
    const { ms, touches } = await this.hands.block(picture);
    if (gone()) return;
    this.stuck.set(false);
    this.phase.set('main');
    this.page.update((page) => donePage(page, { kind: 'huge', picture }));
    const said = words.afterBlock(ms, touches);
    this.line.set(said);
    await Promise.all([this.scene.offMain(), this.pace.read(said)]);
    if (gone()) return;
    this.line.set(words.THE_HAND);
    this.phase.set('over');
    this.scene.showThreads();
  }

  /** The one that is still to be fixed. */
  private nextPhoto(): Picture {
    return PHOTOS[this.page().fixed];
  }

  private add(card: NewCard, mine = false): Card {
    const added: Card = { ...card, id: ++this.lastId, ...(mine && { mine }) };
    this.cards.update((cards) => [...cards, added]);
    return added;
  }

  /**
   * Nothing that the visitor asked for has to be done before going on. What the player adds
   * doesn't count, nor what comes after a huge one: touching the page never stops the story.
   */
  private readonly nothingLeft = () => {
    const theirs = this.cards().find((card) => !card.mine);
    return !theirs || theirs === this.huge;
  };

  /** Resolves when `test` is true: it is looked at again each time something changes. */
  private until(test: () => boolean): Promise<void> {
    if (test()) return Promise.resolve();
    return new Promise((done) => this.waiting.add({ test, done }));
  }

  private check(): void {
    for (const waiting of [...this.waiting]) {
      if (waiting.test() && this.waiting.delete(waiting)) waiting.done();
    }
  }
}

/** Whoever waits for something of a life that is over never goes on. */
const never = () => new Promise<never>(() => undefined);
