import { signal, WritableSignal } from '@angular/core';
import type { Scene, SceneCue, SceneTouch, Waiting } from '../scene/scene';
import type { Box } from '../scene/scene.box';
import { IntroStepId } from '../story.levels';
import { createCalls, INTRO_NUDGES } from '../story.nudge';
import { createPace } from '../story.pace';
import { arrive, clear, Desk, finish, NewCard, paceFor, take, waitingLine } from './intro.desk';
import type { IntroProps, Point } from './intro.props';

/** "Tu página", as the talk sees it. */
export interface PageParts {
  /** On the screen: where the heart is, or where a letter goes in the field. */
  spot(what: 'heart' | 'field', letter?: number): Point;
  /** What is written in the field, whether main got to it or not. */
  value(): string;
  /** Writes in the field for the player. */
  write(text: string): void;
}

/** Whoever says a line. With main busy nobody talks for him: it is told as a note. */
export type Speaker = 'main' | 'note';
export interface Line {
  who: Speaker;
  text: string;
}

/** Something you can answer main. */
export interface Reply {
  id: 'greet' | 'code' | 'five' | 'box';
  label: string;
}

/** What the talk needs from the screen. */
export interface IntroHost {
  scene: Scene;
  props: IntroProps;
  /** The heavy one. */
  box: () => Box;
  /** It outlives each go at the talk: your hearts and your letters stay. */
  desk: WritableSignal<Desk>;
  page: () => PageParts | undefined;
  /** A step was told until its end. */
  finished: (step: IntroStepId) => void;
  /** The name of the first step that was jumped over. */
  missing: () => string | null;
}

/** The step was left: whatever its script was about to do doesn't happen. */
class Over extends Error {}

/** How main waits for each answer. The thread is tied to his hand: greeting him, he can't move it. */
const WAITS: Readonly<Record<Reply['id'], Waiting>> = {
  greet: 'close',
  code: 'reach',
  five: 'close',
  box: 'close',
};
/** This many waiting at once are "several", and not before there was time to read about it. */
const SEVERAL = 3;
const READ_MS = 1200;

/**
 * The talk with main: what is on the screen (as signals), what its script can do, and main at
 * his tray, who takes whatever falls in it by himself. The script reads as a play. The talk goes
 * on by itself until it is the player's turn, and then it waits for as long as it takes: nobody
 * answers for them.
 */
export class IntroPlay {
  readonly step = signal<IntroStepId>('hello');
  readonly line = signal<Line | null>(null);
  readonly before = signal<Line | null>(null);
  /** The line is up just for the time it takes to read it: a tap moves on. */
  readonly reading = signal(false);
  readonly reply = signal<Reply | null>(null);
  /** "Tu página" is on the screen, it doesn't answer, and a hand shows where to touch. */
  readonly page = signal(false);
  readonly iced = signal(false);
  readonly pointing = signal(false);
  /** What is on the screen goes slower than it is, or is just acted. */
  readonly slow = signal(false);
  readonly paused = signal(false);
  /** Everything was said. */
  readonly told = signal(false);

  private readonly pace = createPace();
  private readonly desk: WritableSignal<Desk>;
  private over = false;
  private answer: (() => void) | null = null;
  private touched: (() => void) | null = null;
  /** It is the player's turn, and how main waits for them. */
  private waits: { how: Waiting; since: number } | null = null;
  /** If they take long, main calls them. */
  private readonly calls = createCalls<Line>({
    line: this.line,
    before: this.before,
    call: (text, n) => this.call(text, n),
    can: () => !this.working && !this.waiting,
  });
  private held: (() => void) | null = null;
  /** Everything that ever fell in the tray, and what is still in the air. */
  private arrivals = 0;
  private flying = 0;
  /** Main has a card in his hands, or the box. */
  private working = false;
  private loaded = false;
  /** What waits has been waiting since the box. */
  private late = false;
  private wakers: (() => void)[] = [];

  constructor(private readonly host: IntroHost) {
    this.desk = host.desk;
    this.desk.update(clear);
  }

  /** Plays a script until it ends, or until the step is left. Main works at his tray meanwhile. */
  async run(script: (play: IntroPlay) => Promise<void>): Promise<void> {
    void this.quietly(() => this.attend());
    await this.quietly(() => script(this));
  }

  private async quietly(what: () => Promise<void>): Promise<void> {
    try {
      await what();
    } catch (error) {
      if (!(error instanceof Over)) throw error;
    }
  }

  end(): void {
    this.over = true;
    this.pace.stop();
    this.calls.stop();
  }

  get scene(): Scene {
    this.alive();
    return this.host.scene;
  }

  get props(): IntroProps {
    this.alive();
    return this.host.props;
  }

  enter(step: IntroStepId): void {
    this.alive();
    this.step.set(step);
    this.withdraw();
  }

  finish(step: IntroStepId): void {
    this.alive();
    this.host.finished(step);
  }

  missing(): string | null {
    return this.host.missing();
  }

  // ── The talk ──
  /** Main says a line, and there is time to read it. */
  async say(text: string): Promise<void> {
    this.show(text);
    this.reading.set(true);
    await this.pace.read(text);
    this.alive();
    this.reading.set(false);
  }

  /** A line that is there while something else goes on. */
  show(text: string, who: Speaker = 'main'): void {
    this.alive();
    this.reading.set(false);
    const last = this.line();
    if (last?.text === text) return;
    // The count of what waits goes up in its place: only the last one is worth reading.
    if (last?.who !== 'note' || who !== 'note') this.before.set(last);
    this.line.set({ who, text });
  }

  async wait(ms: number): Promise<void> {
    this.alive();
    await this.pace.wait(ms);
    this.alive();
  }

  /**
   * Waits for that answer, for as long as it takes: its button is on the screen, and a hand shows
   * the same thing done in the room.
   */
  async ask(reply: Reply): Promise<void> {
    this.alive();
    this.reply.set(reply);
    await this.turn(reply.id, WAITS[reply.id], (done) => (this.answer = done));
  }

  /** Waits for the next thing that the player touches or types in the page: a hand shows where. */
  async touch(): Promise<void> {
    this.alive();
    this.pointing.set(true);
    await this.turn(this.loaded ? 'busy' : 'heart', 'close', (done) => (this.touched = done));
    this.pointing.set(false);
  }

  private async turn(
    what: keyof typeof INTRO_NUDGES,
    how: Waiting,
    arm: (done: () => void) => void,
  ): Promise<void> {
    this.waits = { how, since: performance.now() };
    this.listen();
    this.calls.start(INTRO_NUDGES[what]);
    await new Promise<void>((done) =>
      arm(() => {
        this.calls.stop();
        done();
      }),
    );
    this.waits = null;
    this.host.scene.listen(null);
    this.alive();
  }

  /** Main calls the player: with his knuckles on the glass, or with the stamp if he has it. */
  private call(text: string, n: number): void {
    const { scene, props } = this.host;
    if (n) scene.callYou('play');
    else scene.callYou(props.stampGlass() ? 'jump' : 'knock');
    this.show(text, this.iced() ? 'note' : 'main');
  }

  /** The player did something, even if it wasn't what he waits for: he doesn't call them yet. */
  stir(): void {
    this.calls.stir();
  }

  /** Main waits for the player, unless he has a card in his hands: he does one thing at a time. */
  private listen(): void {
    const waits = this.working ? null : this.waits;
    this.host.scene.listen(waits?.how ?? null);
  }

  /** It is the player's turn and nothing else goes on: whoever leaves the tab misses nothing. */
  get idle(): boolean {
    return !!this.waits && !this.working && !this.waiting;
  }

  private withdraw(): void {
    this.reply.set(null);
    this.answer = null;
  }

  /** The player gave that answer, with its button or doing it in the scene. */
  choose(id: Reply['id']): void {
    if (this.over || this.reply()?.id !== id) return;
    this.resume();
    const answer = this.answer;
    this.withdraw();
    answer?.();
  }

  /** The line was read already. */
  skip(): void {
    this.resume();
    this.pace.skip();
  }

  // ── The tray ──
  /** What the field of the page says, whether main got to it or not. */
  typed(): string {
    return this.host.page()?.value() ?? this.desk().typed;
  }

  /** How many cards main hasn't got to: the ones in the tray, and the ones on their way there. */
  private get waiting(): number {
    return this.desk().tray.length + this.flying;
  }

  /** Several of them are waiting at once. */
  get crowded(): boolean {
    return this.waiting >= SEVERAL;
  }

  /** Something for main: it falls in his tray from wherever it was touched. */
  async drop(card: NewCard, from: Point | null = null): Promise<void> {
    if (this.over || !this.page()) return;
    this.arrivals += 1;
    this.flying += 1;
    this.touched?.();
    this.touched = null;
    // With main busy, every touch is told as soon as it is done.
    if (this.iced()) this.show(waitingLine(this.waiting), 'note');
    // Several in a row, by hand, are as good as the button that sends them.
    const read = !!this.waits && performance.now() - this.waits.since > READ_MS;
    if (this.crowded && read) this.choose('five');
    const page = this.host.page();
    const at = card.kind === 'key' ? page?.spot('field', card.text?.length) : page?.spot('heart');
    await this.host.props.fall(card, from ?? at ?? null);
    if (this.over) return;
    this.flying -= 1;
    this.desk.update((desk) => arrive(desk, card));
    this.host.props.wait(this.desk().tray);
    this.wake();
  }

  /** The five of them, one right after the other. */
  async pour(cards: readonly NewCard[]): Promise<void> {
    this.alive();
    const text = cards
      .map((card) => card.text)
      .filter((t) => t !== undefined)
      .at(-1);
    if (text !== undefined) this.host.page()?.write(text);
    for (const card of cards) {
      void this.drop(card);
      await this.wait(130);
    }
  }

  /** Until main has done everything that was waiting. */
  async empty(): Promise<void> {
    this.alive();
    while (this.working || this.waiting) await this.news();
  }

  /** Until nobody has touched anything for a while: the toy isn't taken away from their hands. */
  async quiet(ms: number): Promise<void> {
    for (;;) {
      await this.empty();
      const seen = this.arrivals;
      await this.wait(ms);
      if (seen === this.arrivals) return;
    }
  }

  /** Main at his tray: he takes the first card, does it, stamps it, and looks again. */
  private async attend(): Promise<void> {
    for (;;) {
      while (this.loaded || !this.desk().tray.length) await this.news();
      const pace = paceFor(this.desk(), this.late);
      this.working = true;
      this.listen();
      this.desk.update(take);
      const { doing, tray } = this.desk();
      await this.props.take(doing!, tray, pace);
      await this.props.stamp(pace);
      this.alive();
      this.desk.update(finish);
      await this.props.putAway(pace);
      this.alive();
      this.working = false;
      this.listen();
      if (!this.desk().tray.length) {
        this.late = false;
        this.props.rest();
      }
      this.wake();
    }
  }

  private async news(): Promise<void> {
    await new Promise<void>((resolve) => this.wakers.push(resolve));
    this.alive();
  }

  private wake(): void {
    for (const wake of this.wakers.splice(0)) wake();
  }

  // ── Something heavy ──
  hang(): void {
    this.scene.hang(this.host.box());
  }

  /**
   * Main ends what he is doing and takes the box. Resolves with it in his arms: from then on,
   * whatever falls waits.
   */
  async load(note: string): Promise<void> {
    this.loaded = this.late = true;
    while (this.working) await this.news();
    const held = new Promise<void>((resolve) => (this.held = resolve));
    void this.scene.dropOnMain();
    await held;
    this.props.hands(false);
    this.iced.set(true);
    this.show(note, 'note');
  }

  /** He is done with it, and goes back to his tray. */
  async unload(): Promise<void> {
    this.iced.set(false);
    const put = this.scene.thaw();
    this.props.hands(true);
    await put;
    this.alive();
    this.loaded = false;
    this.wake();
  }

  onCue({ kind }: SceneCue): void {
    if (kind === 'hold') this.held?.();
  }

  /**
   * The box over him is as good as its button, and somebody is behind the door. Main laughs; busy,
   * that touch waits in the tray.
   */
  onTouch({ who }: SceneTouch, at: Point): void {
    if (who === 'box') this.choose('box');
    if (who === 'door' && !this.over && !this.iced()) this.props.peek(true);
    if (this.over || who !== 'main') return;
    if (this.reply()?.id === 'greet') this.choose('greet');
    if (this.iced()) void this.drop({ kind: 'poke' }, at);
  }

  // ── Stopping ──
  pause(): void {
    if (this.paused() || this.over) return;
    this.paused.set(true);
    this.pace.pause();
    this.calls.pause();
    this.host.scene.pause(true);
  }

  /** Goes on. After looking at something else (`again`), the line has all its time to be read. */
  resume(again = false): void {
    if (!this.paused() || this.over) return;
    this.paused.set(false);
    this.host.scene.pause(false);
    this.pace.resume(again);
    this.calls.resume();
  }

  private alive(): void {
    if (this.over) throw new Over();
  }
}
