import { computed, signal } from '@angular/core';
import type { Call } from '../scene/scene';
import {
  createCalls,
  THINK_OF_THE_BOX,
  THINKING_MS,
  TRAVEL_NUDGES,
  wayToCall,
} from '../story.nudge';
import { createPace } from '../story.pace';
import type { Round } from '../story.save';
import { comesBack, dealFor, fateOf, Given, Job, Place, scoreOf, Slot } from './six.deal';
import type { Away, Blocked, Result } from './six.works';
import * as words from './six.words';

/**
 * A round of "Seis cajas": the boxes come down one at a time, the player says who does each one,
 * and what happens happens. What was sent away goes on by itself while the next one comes. It
 * doesn't draw anything nor work: it tells the stage and the ones who work what to do.
 */
export interface Line extends words.Said {
  who: 'main' | 'worker';
}

/** What is seen. Every promise resolves when it was seen. */
export interface SixScene {
  /** It comes down and waits. If it is the one that has just come back, it is already there. */
  hang(job: Job): Promise<void>;
  /** A big one falls on main, and everything stays still: the real work can start. */
  onMain(job: Job): Promise<void>;
  offMain(job: Job): Promise<void>;
  /** A small one: straight to his hands. */
  inHands(job: Job): Promise<void>;
  /** Into the tube. */
  post(job: Job): Promise<void>;
  /** Out of the tube, to the arms of the worker. */
  caught(job: Job): Promise<void>;
  /** The worker sends the answer back. */
  answer(job: Job, label: string): Promise<void>;
  /** The worker can't, and it comes back through the tube. With `later`, there is another one out. */
  giveBack(job: Job, later: boolean): Promise<void>;
  cut(job: Job): Promise<void>;
  /** What is left of a job that was cut, from 1 to 0. */
  pieces(job: Job, left: number): void;
  bin(job: Job): Promise<void>;
  /** It goes there and comes back. */
  refuse(job: Job, place: Place): Promise<void>;
  /** The answer gets to the page. */
  land(job: Job): Promise<void>;
  /** Main waits for the player: to give that box to somebody, or to try the page. */
  yourTurn(what: 'box' | 'button' | null): void;
  /** They take long: main calls them. */
  callThem(how: Call): void;
  /**
   * Somebody did. How many boxes went well, from 0 to 1: that is how big the party is. Main `jumps`
   * only if he is not saying anything: his words are right over his crown.
   */
  cheer(share: number, jumps: boolean): void;
  /** It was the last level: the rooms are dressed for it. */
  dress(): void;
}

/** The ones who work (`SixWorks`). */
export interface SixHands {
  readonly busy: boolean;
  now(job: Job): Result;
  block(job: Job): Promise<Blocked>;
  inPieces(job: Job, left: (share: number) => void): Promise<{ longestMs: number }>;
  away(job: Job): Promise<Away>;
}

/** Whoever remembers what was played. */
export interface SixBook {
  /** A round is over. Returns the best one there was before it. */
  leaveRound(round: Round): Round | null;
  /** What main says of all that was played, after the first round. */
  farewell(): string | null;
}

export type Phase =
  /** A box is on its way. */
  | 'coming'
  /** It is the player's turn. */
  | 'choose'
  /** The box is going where they said. */
  | 'moving'
  /** There are no more boxes, and somebody is still working. */
  | 'waiting'
  /** The page is ready to be tried. */
  | 'ready'
  /** Somebody tried it, and it works. */
  | 'party'
  | 'over';

/** The party, before the numbers. */
const PARTY_MS = 1700;

export class SixPlay {
  readonly round = signal(1);
  readonly jobs = signal<readonly Job[]>([]);
  readonly phase = signal<Phase>('coming');
  /** The box that the player has to give to somebody. */
  readonly job = signal<Job | null>(null);
  readonly line = signal<Line | null>(null);
  /** Main has a big one: the page doesn't answer. */
  readonly stuck = signal(false);
  /** What the page already has. */
  readonly filled = signal<ReadonlySet<Slot>>(new Set());
  readonly total = signal<number | null>(null);
  readonly first = signal<readonly string[]>([]);
  readonly given = signal<readonly Given[]>([]);
  readonly score = computed(() => scoreOf(this.given()));
  /** The best one before this round. */
  readonly best = signal<Round | null>(null);
  /** Nobody can see it: what main says waits, and so do the numbers after the party. */
  readonly paused = signal(false);

  private pace = createPace();
  private readonly calls = createCalls<Line>({
    line: this.line,
    call: (text, n) => {
      this.say(text);
      this.scene.callThem(wayToCall(text, n));
    },
    // With somebody still at the box before, there is something to look at.
    can: () => !this.pending.size,
  });
  /** Each round is a life: what was left of the previous one doesn't go on. */
  private life = 0;
  private places = new Map<number, Place[]>();
  private choose: ((place: Place) => void) | null = null;
  private pressed: (() => void) | null = null;
  private cheered = -Infinity;
  /** What goes on by itself: the worker's jobs and the pieces. */
  private pending = new Set<Promise<void>>();
  /** How many boxes the worker had in this round. */
  private toWorker = 0;
  /** The ones that he still has, or that wait for him in the tube. */
  private withWorker = new Set<Job>();
  /** The worker can only hold one box, and main cuts one at a time. */
  private atWorker = Promise.resolve();
  private atScissors = Promise.resolve();

  constructor(
    private readonly scene: SixScene,
    private readonly hands: SixHands,
    private readonly book: SixBook,
    private readonly random: () => number = Math.random,
  ) {}

  /** The player says who does it. */
  give(place: Place): void {
    const { choose } = this;
    this.choose = null;
    choose?.(place);
  }

  /** With the round over, one of its boxes was touched: main tells where it goes, and why. */
  ask(given: Given): void {
    void this.tell([{ text: words.lesson(given), about: given.job.id }, { text: words.THE_RULE }]);
  }

  /** The button of the page was pressed. It always answers: also before its time, and after. */
  press(): void {
    // Main had a big one: how many touches came meanwhile is the first thing he is about to say.
    if (this.stuck()) return;
    switch (this.phase()) {
      case 'ready':
        return this.pressed?.();
      case 'party':
      case 'over':
        return this.cheer();
      case 'waiting':
        return this.say(words.WAIT_FOR_IT);
      default:
        return this.say(words.NOT_YET);
    }
  }

  pause(): void {
    this.paused.set(true);
    this.pace.pause();
    this.calls.pause();
  }

  /** With `again`, the line that was being read gets all its time back. */
  resume(again = false): void {
    this.paused.set(false);
    this.pace.resume(again);
    this.calls.resume();
  }

  stop(): void {
    this.life++;
    this.pace.stop();
    this.calls.stop();
  }

  /** The player did something, even if it wasn't what he waits for: he doesn't call them yet. */
  stir(): void {
    this.calls.stir();
  }

  /** `dared`: whoever plays said that they already know. */
  async start(round = 1, dared = false): Promise<void> {
    this.stop();
    const { life } = this;
    const gone = () => life !== this.life;
    this.pace = createPace();
    this.places = new Map();
    this.pending = new Set();
    this.atWorker = this.atScissors = Promise.resolve();
    this.toWorker = 0;
    this.withWorker = new Set();
    const deal = dealFor(round, this.random);
    this.round.set(round);
    this.jobs.set(deal);
    this.given.set([]);
    this.stuck.set(false);
    this.total.set(null);
    this.first.set([]);
    // What nobody asks for in this round is already there.
    this.filled.set(new Set(deal.some((j) => j.slot === 'button') ? [] : ['button']));
    this.say(round > 1 ? words.NEXT_ROUND : dared ? words.SHOW_ME : words.FIRST_LINE);

    const waiting = [...deal];
    const back = (job: Job) => waiting.unshift(job);
    for (;;) {
      const job = waiting.shift();
      if (!job) {
        if (!this.pending.size) break;
        this.job.set(null);
        this.phase.set('waiting');
        await Promise.race(this.pending);
        if (gone()) return;
        continue;
      }
      this.job.set(job);
      this.phase.set('coming');
      await this.scene.hang(job);
      if (gone()) return;
      this.phase.set('choose');
      this.scene.yourTurn('box');
      this.calls.start([THINK_OF_THE_BOX], THINKING_MS);
      const place = await new Promise<Place>((chosen) => (this.choose = chosen));
      if (gone()) return;
      this.calls.stop();
      this.scene.yourTurn(null);
      this.phase.set('moving');
      this.line.set(null);
      this.places.set(job.id, [...(this.places.get(job.id) ?? []), place]);
      await this.happen(job, place, back, gone);
      if (gone()) return;
    }

    this.job.set(null);
    this.phase.set('ready');
    this.say(words.READY);
    this.scene.yourTurn('button');
    // It is the prize, and it is the player's: nobody presses it for them.
    this.calls.start(TRAVEL_NUDGES);
    await new Promise<void>((done) => (this.pressed = done));
    if (gone()) return;
    this.calls.stop();
    this.phase.set('party');
    this.scene.yourTurn(null);
    this.line.set(null);
    this.cheer();
    this.best.set(this.book.leaveRound(this.score()));
    const farewell = round === 1 ? this.book.farewell() : null;
    if (farewell) this.scene.dress();
    await this.pace.wait(PARTY_MS);
    this.phase.set('over');
    const ending = words.ending(this.score(), this.given(), this.best());
    await this.tell(farewell ? [{ text: farewell }, ...ending] : ending);
  }

  private cheer(): void {
    const now = performance.now();
    if (now - this.cheered < PARTY_MS) return; // one is still going on
    this.cheered = now;
    const { well, of } = this.score();
    this.scene.cheer(well / of, !this.line());
  }

  /** One thing after the other, instead of whatever he was saying. */
  private async tell(all: readonly words.Said[]): Promise<void> {
    this.pace.stop();
    for (const said of all) {
      this.line.set({ who: 'main', ...said });
      await this.pace.read(said.text);
    }
  }

  private say(text: string, who: Line['who'] = 'main', sorry = false): void {
    this.line.set(text ? { who, text, sorry } : null);
  }

  private async happen(
    job: Job,
    place: Place,
    back: (job: Job) => void,
    gone: () => boolean,
  ): Promise<void> {
    const { scene, hands } = this;
    const fate = fateOf(job, place);
    switch (fate) {
      case 'stuck': {
        await scene.onMain(job);
        if (gone()) return;
        this.stuck.set(true);
        const block = await hands.block(job);
        if (gone()) return;
        this.stuck.set(false);
        this.finish(job, block, block.ms);
        this.say(words.afterStuck(job, block.ms, block.touches), 'main', true);
        return scene.offMain(job);
      }
      case 'quick': {
        await scene.inHands(job);
        if (gone()) return;
        const result = hands.now(job);
        this.say(words.afterQuick(job, result.total ?? 0));
        await scene.land(job);
        if (!gone()) this.finish(job, result);
        return;
      }
      case 'away':
      case 'no-page':
        return this.sendAway(job, back, gone);
      case 'cut': {
        await scene.cut(job);
        if (gone()) return;
        this.say(words.whileCut(job));
        this.atScissors = this.atScissors.then(async () => {
          if (gone()) return;
          const { longestMs } = await hands.inPieces(job, (left) => scene.pieces(job, left));
          if (!gone()) this.finish(job, {}, longestMs);
        });
        this.goOn(this.atScissors);
        return;
      }
      case 'binned':
        await scene.bin(job);
        if (gone()) return;
        this.say(words.BINNED);
        return this.finish(job);
      default: {
        await scene.refuse(job, place);
        const reason = words.comesBackFor(job, fate);
        if (reason) this.say(reason.text, reason.who);
        back(job);
      }
    }
  }

  /** To the worker. The next box comes once he has this one, or right away if he has another. */
  private async sendAway(job: Job, back: (job: Job) => void, gone: () => boolean): Promise<void> {
    const { scene, hands, withWorker } = this;
    const comeBack = comesBack(fateOf(job, 'worker'));
    await scene.post(job);
    if (gone()) return;
    // The real jobs are over long before what is seen: he can be free, and still with a box.
    const waits = withWorker.size > 0;
    withWorker.add(job);
    /** The player has another one already: this one comes down after it. */
    const another = () => !!this.job() && this.job() !== job;
    // If he is really busy, it goes to wait where messages do. If not, he gets it when it falls.
    const early = hands.busy ? hands.away(job) : null;
    early?.catch(() => undefined); // whoever waits for it will see to it
    let has: () => void = () => undefined;
    const caught = new Promise<void>((done) => (has = done));
    const trip = this.atWorker.then(async () => {
      if (gone()) return;
      await scene.caught(job);
      has();
      if (gone()) return;
      try {
        const away = await (early ?? hands.away(job));
        if (gone()) return;
        if (away.noPage) {
          const later = another();
          await scene.giveBack(job, later);
          if (gone()) return;
          const reason = words.comesBackFor(job, 'no-page', later);
          if (reason) this.say(reason.text, reason.who);
          return back(job);
        }
        await scene.answer(job, away.total === undefined ? '¡ya!' : String(away.total));
        if (gone()) return;
        this.finish(job, away);
        const text = words.afterTrip(job, away.total ?? 0, away);
        if (text) this.say(text, 'worker');
      } catch {
        if (gone()) return;
        await scene.giveBack(job, another());
        this.say(words.WORKER_BROKE, 'main', true);
        back(job);
      }
    });
    this.atWorker = trip;
    this.goOn(trip);
    void trip.finally(() => withWorker.delete(job));
    if (waits) return;
    await (comeBack ? trip : caught);
    if (!gone() && !comeBack) this.say(words.whileAway(job, this.toWorker++));
  }

  private goOn(work: Promise<void>): void {
    this.pending.add(work);
    void work.finally(() => this.pending.delete(work));
  }

  /** It is done, and the page has it. */
  private finish(job: Job, { total, first }: Result = {}, stuckMs = 0): void {
    if (total !== undefined) this.total.set(total);
    if (first) this.first.set(first);
    this.filled.update((slots) => new Set(slots).add(job.slot));
    const places = this.places.get(job.id) ?? [];
    this.given.update((given) => [...given, { job, places, stuckMs }]);
  }
}
