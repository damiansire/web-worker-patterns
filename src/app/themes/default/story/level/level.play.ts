import { computed, signal } from '@angular/core';
import { afterNextPaint } from '../../../../core/domain/thread-demo';
import { TimedCount } from '../../../../core/domain/workers/primes.worker.logic';
import { WorkerLike } from '../../../../core/domain/workers/worker-like';
import type { Load, Scene, SceneTouch, Who } from '../scene/scene';
import type { Mood } from '../story.music.logic';
import { createPace } from '../story.pace';
import type { StarId } from '../story.stars';
import { Lane, longestMs, Round, Tap, tappedAt, waitOf } from '../story.taps';
import type { PageParts, Thing } from './level.page';
import type { Sliced } from './level.slices';

/** The compositor isn't in the scene with the other two: he is under the page. */
export type Cast = Who | 'compositor';

/** Who says a line. A note is said by nobody: main is busy, he can't talk. */
export type Speaker = Cast | 'note';

export interface Line {
  who: Speaker;
  text: string;
}

/** A button of the talk: something the player can do now. */
export interface Choice {
  id: string;
  label: string;
  /** Whose job it would be: the button wears their face and their color. */
  who?: Cast;
  /** It has no button of its own: it is answered by touching that thing of the page. */
  thing?: Thing;
  icon?: 'box' | 'door' | 'page' | 'again';
  /** The box, cut into this many pieces. The button shows it. */
  pieces?: number;
  /** There is a star to win there. */
  star?: boolean;
}

export const AGAIN: Choice = { id: 'again', label: 'Otra vez', icon: 'again' };

/** What a level needs from the screen it is played on. */
export interface PlayHost {
  scene: Scene;
  page: PageParts;
  /** The heavy job, for a fixed time, on the thread that calls it. It can go on `from` a limit. */
  work: (ms: number, from?: number) => TimedCount;
  /** A new worker that does that very job up to a given number (`primes.worker`). */
  newWorker: () => WorkerLike;
  has: (star: StarId) => boolean;
  /** Saves the star and takes it to the title. */
  win: (star: StarId) => void;
  mood: (mood: Mood) => void;
  /** How many times the music was cut, because main came late to it. Null if nobody hears it. */
  musicCuts: () => number | null;
  /** The ice of the page breaks: main is back. */
  iceBreaks: () => void;
  /** The lid under the page: the compositor comes out. */
  hatchOpens: () => void;
  /** The code of the level comes in, whole and still. */
  showCode: () => void;
  /** The level starts again, from its first line. */
  restart: () => void;
}

/** What main's music did while he worked. Null with the sound off. */
export type Music = 'cut' | 'whole' | null;

/** How main's go at the box went. All measured. */
export interface MainWork extends TimedCount {
  ms: number;
  /** When it started and when it ended. */
  from: number;
  to: number;
  /** What was touched meanwhile. */
  taps: Tap[];
  music: Music;
}

export type WorkerWork = { ms: number; count: number; taps: readonly Tap[] } | { error: string };

/** Ticks that fit in a row of lamps. */
export const LAMPS = 8;
/** The touches made while main was busy come right after, before anything else that waits. */
const FLUSH_MS = 60;
/** The bars start a little before the job. */
const LEAD_MS = 150;

const painted = () => new Promise<void>((done) => afterNextPaint(done));

/** The level was left, or it started over: whatever its script was about to do doesn't happen. */
class Over extends Error {}

/**
 * One go at a level: what is on the screen (as signals) and what its script can do. The scripts
 * read as a play: someone says something, the box falls, the worker comes in. The work they talk
 * about is real, and every number they say comes from here.
 *
 * Nothing in it can outlive the level: once it is `end`ed, no wait resolves and no step runs.
 */
export class LevelPlay {
  readonly line = signal<Line | null>(null);
  readonly before = signal<Line | null>(null);
  /** The line is up just for the time it takes to read it: a tap moves on. */
  readonly reading = signal(false);
  readonly choices = signal<readonly Choice[]>([]);
  /** The page doesn't answer: main has the box. */
  readonly iced = signal(false);
  /** Meanwhile, how long he is going to be away, in ms: a ring in the corner empties in that time. */
  readonly ring = signal<number | null>(null);
  /** Until somebody asks for him, all that is seen of the compositor is his hand. */
  readonly compositor = signal<'hidden' | 'out'>('hidden');
  /** Something of his is moving: he turns the crank. */
  readonly cranks = signal(true);
  readonly rounds = signal<readonly Round[]>([]);
  /** The line that no touch should pass, in ms, once there is one. */
  readonly goal = signal<number | null>(null);
  readonly paused = signal(false);
  /** The script said all it had to say: what is left is going on, or playing again. */
  readonly told = signal(false);
  /** What is asked is only for a star that was left behind: you can also go on without it. */
  readonly optional = computed(() => !this.told() && this.choices().some((c) => c.star));

  private readonly pace = createPace();
  private readonly owned = new Set<WorkerLike>();
  private answer: ((id: string) => void) | null = null;
  /** The question on the screen goes away by itself. */
  private inviting = false;
  private over = false;
  /** Main has the box: touches wait. */
  private taken = false;
  private waiting: Tap[] = [];
  /** He has it in pieces: he gets to them in between. */
  private slicing = false;
  /** How long a job in pieces was on pause: in its round, that time doesn't exist. */
  private rested = 0;
  private restedAt = 0;

  constructor(private readonly host: PlayHost) {}

  /** Plays a script until it ends, or until the level is left. */
  async run(script: (play: LevelPlay) => Promise<void>): Promise<void> {
    try {
      await script(this);
    } catch (error) {
      if (!(error instanceof Over)) throw error;
    }
  }

  end(): void {
    this.over = true;
    this.pace.stop();
    for (const worker of this.owned) worker.terminate();
    this.owned.clear();
  }

  get scene(): Scene {
    this.alive();
    return this.host.scene;
  }

  get page(): PageParts {
    this.alive();
    return this.host.page;
  }

  // ── The talk ──
  /** Someone says a line, and there is time to read it. */
  async say(who: Speaker, text: string): Promise<void> {
    this.show(who, text);
    this.reading.set(true);
    await this.pace.read(text);
    this.alive();
    this.reading.set(false);
  }

  /** Someone says a line while something else goes on. */
  show(who: Speaker, text: string): void {
    this.alive();
    this.reading.set(false);
    this.before.set(this.line());
    this.line.set({ who, text });
  }

  async wait(ms: number): Promise<void> {
    this.alive();
    await this.pace.wait(ms);
    this.alive();
  }

  /** Waits for the player, for as long as it takes. Resolves with the button that was pressed. */
  async ask(...choices: Choice[]): Promise<string> {
    this.alive();
    this.choices.set(choices);
    // Whoever asks waits for you. After the last line, nobody does.
    const his = this.line()?.who === 'main' && !this.told();
    if (his) this.scene.listen(true);
    const id = await new Promise<string>((answer) => (this.answer = answer));
    this.alive();
    if (his) this.scene.listen(false);
    return id;
  }

  /** The last line. From here you go on, or play it again. */
  async goodbye(text: string): Promise<void> {
    this.told.set(true);
    this.show('main', text);
    await this.ask(AGAIN);
    this.host.restart();
  }

  /** Something the player can do. After `ms` the level goes on without it. */
  async invite(choice: Choice, ms: number): Promise<void> {
    this.inviting = true;
    await Promise.race([this.ask(choice), this.wait(ms)]);
    this.scene.listen(false);
    this.inviting = false;
    this.answer = null;
    this.choices.set([]);
  }

  /** Nothing is running: the level waits for the player, for as long as it takes. */
  get idle(): boolean {
    return this.answer !== null && !this.inviting;
  }

  /** The player pressed a button of the talk, or did the same thing in the scene. */
  choose(id: string): void {
    const answer = this.answer;
    if (!answer || !this.choices().some((c) => c.id === id)) return;
    this.resume();
    this.answer = null;
    this.choices.set([]);
    answer(id);
  }

  /** The line was read already. */
  skip(): void {
    this.resume();
    this.pace.skip();
  }

  // ── The rounds ──
  /** A box hangs over main: a new round. Until it falls he is free, and he answers. */
  hang(load: Load): void {
    this.scene.hang(load);
    if (this.rounds().at(-1)?.jobs.length) this.open();
  }

  /** The one before stays, unless nobody got to have a box in it. */
  private open(round: Partial<Round> = {}): void {
    this.rounds.update((rounds) => [
      ...rounds.filter((r) => r.jobs.length),
      { start: performance.now(), jobs: [], taps: [], ...round },
    ]);
  }

  /** Somebody asked for the compositor: the lid opens, and there he is. */
  meetCompositor(): void {
    this.compositor.set('out');
    this.host.hatchOpens();
  }

  /** The last round, with something new in it. */
  private add(news: Partial<Round>): void {
    this.rounds.update((rounds) => [
      ...rounds.slice(0, -1),
      { ...rounds[rounds.length - 1], ...news },
    ]);
  }

  // ── The work ──
  /** From here on, what does the music do? Whether it was cut is counted by whoever plays it. */
  private listenToMusic(): () => Music {
    const before = this.host.musicCuts();
    return () => {
      const after = this.host.musicCuts();
      if (before === null || after === null) return null;
      return after > before ? 'cut' : 'whole';
    };
  }

  /**
   * Main does the job himself. With a `note` it is a heavy one: the page gets iced and stops for
   * real, for about `ms`. Everything that has to be seen meanwhile is on the screen before that,
   * because nobody draws until it ends. When this resolves the ice is off, and whatever is said
   * right after changes together with it. A light one doesn't take the bars from the two clocks.
   * A `silent` one leaves nothing at all moving, not even the ring.
   */
  async mainWorks({
    ms,
    note,
    load,
    silent = false,
  }: {
    ms: number;
    note?: string;
    load?: Load;
    silent?: boolean;
  }): Promise<MainWork> {
    await this.scene.dropOnMain(load);
    this.alive();
    // From here on nobody answers. Until now he could, and he did.
    this.taken = true;
    this.waiting = [];
    await this.wait(0); // on pause the page doesn't get stuck
    const last = this.rounds().at(-1);
    const counts = !!note || !last?.ticks;
    // The two clocks are part of what is about to happen; what he answered until now isn't.
    if (counts && (!last?.ticks || last.jobs.length)) this.open();
    if (note) {
      this.iced.set(true);
      if (!silent) this.ring.set(ms);
      this.show('note', note);
    }
    await painted();
    await painted();
    this.alive();
    const music = this.listenToMusic();
    const from = performance.now();
    const done = this.host.work(ms); // <- the page stops here
    const to = performance.now();
    await new Promise((flushed) => setTimeout(flushed, FLUSH_MS));
    this.alive();
    // Only the ones made while he was busy waited: he was already back for the last ones. And the
    // ones from right before get their answer now too: until now nobody could draw it.
    const taps = this.waiting
      .filter((tap) => tap.at < to)
      .map((tap) => ({ ...tap, handled: Math.max(tap.handled, to) }));
    this.taken = false;
    this.iced.set(false);
    this.ring.set(null);
    if (note) this.host.iceBreaks();
    if (counts) {
      this.add({ jobs: [{ lane: 'main', from, to }], taps });
      if (!this.rounds().at(-1)?.ticks) {
        this.add({ start: Math.min(from, ...taps.map((tap) => tap.at)) - LEAD_MS });
      }
    }
    return { ...done, from, to, ms: to - from, taps, music: music() };
  }

  /**
   * The same job, one piece at a time. After each one he stops for a moment and the browser brings
   * him whatever came: a touch waits for one piece at most. Nothing gets iced, and everything is
   * drawn as often as he stops.
   */
  async mainWorksInPieces({
    ms,
    pieces,
    meanwhile,
  }: {
    ms: number;
    pieces: number;
    meanwhile: string;
  }): Promise<Sliced & TimedCount & { music: Music }> {
    await this.scene.dropOnMain();
    this.alive();
    this.open({ pieces });
    this.slicing = true;
    this.rested = 0;
    this.show('main', meanwhile);
    await painted();
    await painted();
    this.alive();

    const music = this.listenToMusic();
    const clock = () => performance.now() - this.rested;
    const jobs: { lane: Lane; from: number; to: number }[] = [];
    let { limit, count } = { limit: 1, count: 0 };
    for (let i = 1; i <= pieces; i++) {
      const from = clock();
      const piece = this.host.work(ms / pieces, limit);
      const to = clock();
      limit = piece.limit;
      count += piece.count;
      jobs.push({ lane: 'main', from, to });
      this.add({ jobs: [...jobs], start: jobs[0].from - LEAD_MS });
      this.scene.piece(i);
      // <- And here he looks at his tray. With 0, the timers that are due would wait for the next one.
      await this.wait(1);
    }
    // The ones of the last piece come right after it.
    await new Promise((flushed) => setTimeout(flushed, FLUSH_MS));
    this.alive();
    this.slicing = false;
    this.rested = 0;
    const end = jobs[jobs.length - 1].to;
    const round = this.rounds()[this.rounds().length - 1];
    const taps = round.taps.filter((tap) => tap.at < end);
    this.add({ taps });
    return {
      limit,
      count,
      pieces,
      longest: longestMs(round),
      stops: jobs.slice(1).reduce((all, { from }, i) => all + from - jobs[i].to, 0),
      waits: taps.map(waitOf),
      music: music(),
    };
  }

  /** The worker takes a box. You were asked to touch main meanwhile: it counts from here. */
  async hand(load?: Load): Promise<void> {
    this.alive();
    this.open();
    await this.scene.handToWorker(load);
    this.alive();
  }

  /**
   * A real worker does the same job, with the box in his hands (`hand`). Main is free: he gets to
   * every touch right away.
   */
  async workerWorks(limit: number): Promise<WorkerWork> {
    this.alive();
    const from = performance.now();
    const early = this.rounds()[this.rounds().length - 1].taps.map((tap) => tap.at);
    this.add({
      start: Math.min(from, ...early) - LEAD_MS,
      jobs: [{ lane: 'worker', from, to: null }],
    });
    // Main has nothing to do but wait for your touches.
    this.scene.listen(true);
    const worker = this.host.newWorker();
    this.owned.add(worker);
    const result = await new Promise<{ count: number } | { error: string }>((resolve) => {
      worker.onmessage = ({ data }: MessageEvent<{ type?: string; count?: number }>) => {
        if (data?.type === 'result') resolve({ count: data.count ?? 0 });
      };
      worker.onerror = (event) => {
        event.preventDefault();
        resolve({ error: event.message || 'no arrancó' });
      };
      worker.postMessage({ command: 'compute', limit });
    });
    const to = performance.now();
    this.scene.listen(false);
    this.add({ jobs: [{ lane: 'worker', from, to }] });
    worker.terminate();
    this.owned.delete(worker);
    await this.wait(0); // with the level paused, the answer waits too
    if ('error' in result) return result;
    return { ...result, ms: to - from, taps: this.rounds()[this.rounds().length - 1].taps };
  }

  // ── The two clocks ──
  /** Main's and the worker's start together, from zero. */
  startClocks(): void {
    this.page.startLamps();
    this.open({ ticks: { main: [], worker: [] } });
  }

  /** One of them ticked, at `at`. */
  tick(lane: Lane, at: number): void {
    const ticks = this.rounds().at(-1)?.ticks;
    if (ticks) this.add({ ticks: { ...ticks, [lane]: [...ticks[lane], at] } });
  }

  /** How many times each one ticked between two moments. */
  ticksBetween(lane: Lane, from: number, to: number): number {
    const ticks = this.rounds().at(-1)?.ticks?.[lane] ?? [];
    return ticks.filter((at) => at > from && at <= to).length;
  }

  /** Waits until both rows of lamps are full. */
  async clocksDone(): Promise<void> {
    const left = (lane: Lane) => LAMPS - (this.rounds().at(-1)?.ticks?.[lane].length ?? LAMPS);
    while (left('main') > 0 || left('worker') > 0) await this.wait(100);
  }

  /** Main, or the button of the page, was touched. */
  touch(timeStamp: number, spot: Tap['spot'] = null): void {
    if (this.over) return;
    const handled = performance.now();
    const at = tappedAt(timeStamp, handled);
    if (this.taken) {
      this.waiting.push({ at, handled, spot });
      return;
    }
    if (!this.rounds().length) this.open();
    const { jobs, taps, ticks } = this.rounds()[this.rounds().length - 1];
    // Once the box is done the round is over, and what it left on the screen is being told.
    if (ticks || (!this.slicing && jobs.some((job) => job.to !== null))) return;
    const tap = { at: at - this.rested, handled: handled - this.rested, spot };
    this.add({ taps: [...taps, tap] });
    if (this.slicing) this.host.scene.tray.pass(taps.length + 1);
  }

  onTouch({ who, at, x, y }: SceneTouch): void {
    if (who === 'main') this.touch(at, { x, y });
    // The door and the box do the same as their buttons.
    if (who === 'door') this.choose('knock');
    if (who === 'box') this.choose('drop');
  }

  // ── The level ──
  has(star: StarId): boolean {
    return this.host.has(star);
  }

  win(star: StarId): void {
    this.alive();
    if (!this.has(star)) this.host.win(star);
  }

  mood(mood: Mood): void {
    this.alive();
    this.host.mood(mood);
  }

  showCode(): void {
    this.alive();
    this.host.showCode();
  }

  pause(): void {
    if (this.paused() || this.over) return;
    this.paused.set(true);
    this.restedAt = performance.now();
    this.pace.pause();
    this.host.scene.pause(true);
    this.host.page.pause(true);
  }

  resume(): void {
    if (!this.paused() || this.over) return;
    this.paused.set(false);
    if (this.slicing) this.rested += performance.now() - this.restedAt;
    this.host.scene.pause(false);
    this.host.page.pause(false);
    this.pace.resume();
  }

  private alive(): void {
    if (this.over) throw new Over();
  }
}
