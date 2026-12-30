import { computed, signal } from '@angular/core';
import { afterNextPaint } from '../../../../core/domain/thread-demo';
import { ChoreOrder, ChoreReport } from '../../../../core/domain/workers/chores.worker.logic';
import { Picture } from '../../../../core/domain/workers/photo.pictures';
import {
  PhotoJob,
  PhotoOrder,
  PhotoReport,
  Strip,
  STRIPS,
} from '../../../../core/domain/workers/photo.worker.logic';
import { WorkerLike } from '../../../../core/domain/workers/worker-like';
import type { Helper, Load, Scene, SceneTouch, Who } from '../scene/scene';
import type { Answer, Box } from '../scene/scene.box';
import type { Mood } from '../story.music.logic';
import {
  createCalls,
  Nudges,
  THERE_IS_ANOTHER_GO,
  THINK_IT_OVER,
  THINKING_MS,
  wayToCall,
} from '../story.nudge';
import { createPace } from '../story.pace';
import type { Mark } from '../story.save';
import { FIRST_TIME, StarId } from '../story.stars';
import { LAMPS, Lane, longestMs, Round, silentMs, Tap, tappedAt, waitOf } from '../story.taps';
import type { PageParts, Thing } from './level.page';
import type { Sliced } from './level.slices';

/** The compositor isn't in the scene with the other two: he is under the page. */
export type Cast = Who | 'compositor';
/** Whoever has a face: now and then there is one more worker, that doesn't say a word. */
export type Face = Cast | 'other';

/** Who says a line. A note is said by nobody: main is busy, he can't talk. */
export type Speaker = Cast | 'note';

export interface Line {
  who: Speaker;
  text: string;
  /** What else there is to read meanwhile, somewhere else on the screen. */
  besides?: string;
}

/** A button of the talk: something the player can do now. */
export interface Choice {
  id: string;
  label: string;
  /** Whose job it would be: the button wears their face and their color. */
  who?: Face;
  /** It has no button of its own: it is answered by touching that thing of the page. */
  thing?: Thing;
  icon?: 'box' | 'door' | 'page' | 'again';
  /** The box, cut into this many pieces. The button shows it. */
  pieces?: number;
  /** There is a star to win there. */
  star?: boolean;
  /** What main says if it is the only thing to do and it takes long. */
  nudges?: Nudges;
  /** Touching main, or the button of the page, is this same answer: the finger is already there. */
  byTouch?: boolean;
}

export const AGAIN: Choice = { id: 'again', label: 'Otra vez', icon: 'again' };

/**
 * How a level is played: from what is missing, whole again, one more box for whoever missed the last
 * one (the rematch), or its hard round.
 */
export type Way = 'missing' | 'whole' | 'rematch' | 'hard';

/** What there is to play once a level is over. */
export interface Next {
  /** The button that brings it says what is different. */
  label: string;
  way: Way;
  /** There is a star to win there. */
  star?: boolean;
  /** What main says of it, once his last line has been read. */
  tells?: string;
}

/** What is in a heavy box: a photo to fix, or a list to sort, that is one single call. */
export type Job = Picture | 'list';

/** What is left of a level, in a few words: two halves, for its stamp. */
export interface Seal {
  words: readonly [string, string];
  /** It has just been won. If not, it is from another day. */
  fresh: boolean;
}

/** Where a job is seen in the page. */
export interface Sheet {
  id: number;
  job: Job;
  /** Who has it, once somebody does. */
  by: Lane | null;
  /** It was fixed another day: nobody has to do it again. */
  fixed?: boolean;
  /** How the list starts, once it is sorted. */
  list?: readonly string[];
}

/** What a level needs from the screen it is played on. */
export interface PlayHost {
  scene: Scene;
  page: PageParts;
  /** The box a job comes in. */
  box: (job: Job) => Box;
  /** A photo fixed on the thread that calls this: a strip each time it is asked for one. */
  fix: (job: PhotoJob) => Iterable<Strip>;
  /** A list sorted in one call that takes about `ms`. This is how it starts. */
  sort: (ms: number) => string[];
  /** A new worker that does that same job. */
  newWorker: (job: Job) => WorkerLike;
  /** The way out was seen another day, and the question was left for later. */
  reached: () => boolean;
  /** It was seen now. */
  reach: () => void;
  /** The last question was answered wrong, today or another day. */
  erred: () => boolean;
  /** It was now. */
  err: () => void;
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
  /** The level is over: everybody in the room is happy. */
  cheer: () => void;
  /** Whoever wanted the code of the level found it by themselves. */
  sawCode: () => boolean;
  /** Main says where the code is: its button calls for it, and he points at it. */
  pointAtCode: () => void;
  /** How the level went the last time it was played to the end, or null if it isn't known. */
  last: Mark | null;
  /** And how it went now. */
  leaveMark: (mark: number) => void;
  /** Once more, in one of its ways. */
  restart: (way: Way) => void;
}

/** What main's music did while he worked. Null with the sound off. */
export type Music = 'cut' | 'whole' | null;

/** How main's go at the box went. All measured. */
export interface MainWork {
  ms: number;
  /** When it started and when it ended. */
  from: number;
  to: number;
  /** What was touched meanwhile. */
  taps: Tap[];
  /** How many touches came too soon, with the box still on its way: those he did answer. */
  early: number;
  music: Music;
}

export type WorkerWork = { ms: number; answer: Answer; taps: readonly Tap[] } | { error: string };
/** The worker didn't get there, or he broke halfway. */
const BROKEN = { error: 'no terminó' };

/**
 * How many sheets there were, of all the goes: the page knows them by their number, and the photo
 * that was lent to a worker in one go can't be the one of the next.
 */
let sheetsSoFar = 0;

/** A question that has just come up wasn't read by anybody: a tap that soon was for what was there. */
const UNREAD_MS = 450;
/** The touches made while main was busy come right after, before anything else that waits. */
const FLUSH_MS = 60;
/** The bars start a little before the job. */
const LEAD_MS = 150;
/** A worker is at a photo from another day for longer than main was: he may get less of a busy PC. */
const KEPT_MS = 4500;
/** Whoever goes on with the talk by touching the bubble does it more often than this. */
const STILL_TAPPING_MS = 1300;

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
  /** They have just come up: there is a question that nobody could have read yet, and it can't be answered. */
  readonly unread = signal(false);
  /** The page doesn't answer: main has the box. */
  readonly iced = signal(false);
  /** Meanwhile, how long he is going to be away, in ms: a ring in the corner empties in that time. */
  readonly ring = signal<number | null>(null);
  /** Until somebody asks for him, all that is seen of the compositor is his hand. */
  readonly compositor = signal<'hidden' | 'out'>('hidden');
  /** Something of his is moving: he turns the crank. */
  readonly cranks = signal(true);
  readonly rounds = signal<readonly Round[]>([]);
  /** The jobs on the page. The last one is what is in the box. */
  readonly sheets = signal<readonly Sheet[]>([]);
  /** The line that no touch should pass, in ms, once there is one. */
  readonly goal = signal<number | null>(null);
  readonly paused = signal(false);
  /** The stars that go with what is being asked: the next answer can win them. */
  readonly stakes = signal<readonly StarId[]>([]);
  /** The one that just got away with a wrong answer. Whoever draws it leaving says when it is gone. */
  readonly missed = signal<StarId | null>(null);
  /** How many answers were wrong so far. */
  misses = 0;
  /** The script said all it had to say: what is left is going on, or playing again. */
  readonly told = signal(false);
  /** And this is what is left of it. */
  readonly seal = signal<Seal | null>(null);
  /** What is asked is only for a star that was left behind: you can also go on without it. */
  readonly optional = computed(() => !this.told() && this.choices().some((c) => c.star));

  private readonly pace = createPace();
  private readonly owned = new Set<WorkerLike>();
  /** The last photo main fixed whole, and how much he worked on each strip. */
  private did: { picture: Picture; passes: readonly number[] } | null = null;
  private answer: ((id: string) => void) | null = null;
  /** If you take long with the only thing there is to do, main calls you. */
  private readonly calls = createCalls<Line>({
    line: this.line,
    before: this.before,
    call: (text, n) => {
      this.show('main', text);
      this.scene.callYou(wayToCall(text, n));
    },
    can: () => !this.elsewhere,
  });
  /** The player is reading the code, at the side: nobody calls them from here. */
  elsewhere = false;
  private over = false;
  /** Main has the box: touches wait. */
  private taken = false;
  private waiting: Tap[] = [];
  /** The touches he answered since the last thing that was asked. */
  private answered = 0;
  /** He has it in pieces: he gets to them in between. */
  private slicing = false;
  private pausedAt = 0;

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
    this.calls.stop();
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
  /** Someone says a line, and there is time to read it, and what there is `besides`. */
  async say(who: Speaker, text: string, besides?: string): Promise<void> {
    this.show(who, text, besides);
    this.reading.set(true);
    await this.pace.read(besides ? `${text} ${besides}` : text);
    this.alive();
    this.reading.set(false);
  }

  /** Someone says a line while something else goes on. */
  show(who: Speaker, text: string, besides?: string): void {
    this.alive();
    this.reading.set(false);
    this.before.set(this.line());
    this.line.set({ who, text, besides });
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
    // With only one there is nothing to be wrong about: it can be pressed right away.
    if (choices.length > 1) {
      this.unread.set(true);
      void this.pace.wait(UNREAD_MS).then(() => this.unread.set(false));
    }
    // Whoever asks waits for you. After the last line, nobody does.
    const his = this.line()?.who === 'main' && !this.told();
    if (his) this.scene.listen('ear');
    const [{ nudges }, another] = choices;
    const isQuestion = his && !!another && !choices.some((c) => c.id === AGAIN.id);
    const isWorthMore = this.stakes().some((star) => FIRST_TIME.has(star));
    if (isQuestion) {
      this.calls.start([isWorthMore ? THERE_IS_ANOTHER_GO : THINK_IT_OVER], THINKING_MS);
    } else if (nudges) this.calls.start(nudges);
    const id = await new Promise<string>(
      (answer) =>
        (this.answer = (id) => {
          this.calls.stop();
          answer(id);
        }),
    );
    this.alive();
    if (his) this.scene.listen(null);
    return id;
  }

  /**
   * The last line. From here you go on, or play again: what main has to say about that comes after
   * it, with the buttons already there. Nobody has to wait for him. With `code`, once there was time
   * to read it, main says where the code is, unless it was opened before.
   */
  async goodbye(text: string, { label, way, star, tells }: Next, code?: string): Promise<void> {
    this.told.set(true);
    if (tells || code) void this.run(() => this.tellsAfter(text, tells, code));
    else this.show('main', text);
    // Something new isn't "again".
    const icon = way === 'hard' && tells ? undefined : AGAIN.icon;
    await this.ask({ ...AGAIN, label, icon, star });
    this.host.restart(way);
  }

  /**
   * The name of the code is a button too, and it comes up right under the finger of whoever was
   * touching the bubble: it doesn't answer until they stop. By then they are looking, so main
   * points at the other one.
   */
  private async tellsAfter(last: string, tells?: string, code?: string): Promise<void> {
    await this.say('main', last, this.seal()?.words.join(' '));
    if (tells) {
      if (code && !this.host.sawCode()) {
        await this.say('main', tells);
      } else {
        this.show('main', tells);
        return;
      }
    }
    if (!code || this.host.sawCode()) return;
    this.show('main', code);
    this.reading.set(true);
    await this.pace.quiet(STILL_TAPPING_MS);
    this.alive();
    this.reading.set(false);
    if (!this.host.sawCode()) this.host.pointAtCode();
  }

  /** The player did something, even if it wasn't what he waits for: he doesn't call them yet. */
  stir(): void {
    this.calls.stir();
  }

  /** Nothing is running: the level waits for the player, for as long as it takes. */
  get idle(): boolean {
    return this.answer !== null;
  }

  /** The player pressed a button of the talk, or did the same thing in the scene. False if it doesn't count. */
  choose(id: string): boolean {
    const answer = this.answer;
    if (!answer || this.unread() || !this.choices().some((c) => c.id === id)) return false;
    this.resume();
    this.answer = null;
    this.answered = 0;
    this.choices.set([]);
    answer(id);
    return true;
  }

  /** The line was read already. */
  skip(): void {
    this.resume();
    this.pace.skip();
  }

  // ── The rounds ──
  /**
   * This photo is on the page as it was left another day: fixed, and with who did it. It is there at
   * once, in small, and a worker brings it as sharp as it was. Nobody waits for him.
   */
  keeps(photo: Picture, by: Lane): void {
    const sheet = { ...this.sheetOf(photo, by), fixed: true };
    this.sheets.set([sheet]);
    void this.run(async () => {
      await painted();
      this.alive();
      if (!this.sheets().includes(sheet)) return; // another one came in its place
      const worker = this.hires(photo);
      await this.asks(worker, this.orderFor(sheet, KEPT_MS), sheet);
      this.fires(worker);
    });
  }

  /** This is on the page, as it came. */
  lay(...jobs: Job[]): void {
    const last = this.sheets().slice(-jobs.length);
    if (last.length === jobs.length && last.every(({ job, by }, i) => job === jobs[i] && !by)) {
      return;
    }
    this.sheets.set(jobs.map((job) => this.sheetOf(job)));
  }

  private sheetOf(job: Job, by: Sheet['by'] = null): Sheet {
    return { id: ++sheetsSoFar, job, by };
  }

  /**
   * A box hangs over main: a new round. Until it falls he is free, and he answers. It can also
   * wait for the round (`keeps`), so that what is on the screen can still be compared with it. And
   * it can bring two photos.
   */
  hang(job: Job, { keeps = false, second }: { keeps?: boolean; second?: Picture } = {}): void {
    const jobs = second ? [job, second] : [job];
    this.scene.hang(this.boxOf(jobs));
    this.lay(...jobs);
    if (!keeps && this.rounds().at(-1)?.jobs.length) this.open();
  }

  private boxOf(jobs: readonly Job[]): Box {
    const [box, second] = jobs.map((job) => this.host.box(job));
    return second ? { ...box, second: second.print } : box;
  }

  /** Everything nobody has yet is his. */
  private takes(by: Lane): void {
    this.sheets.update((sheets) => sheets.map((sheet) => (sheet.by ? sheet : { ...sheet, by })));
  }

  private sheetsOf(by: Lane): readonly Sheet[] {
    return this.sheets().filter((sheet) => sheet.by === by);
  }

  /** The one before stays, unless nobody got to have a box in it. */
  private open(round: Partial<Round> = {}): void {
    this.rounds.update((rounds) => [
      ...rounds.filter((r) => r.jobs.length),
      { start: performance.now(), jobs: [], taps: [], ...round },
    ]);
  }

  /** Somebody gets the box. The two clocks are part of what is about to happen; the rest isn't. */
  private begin(): void {
    const last = this.rounds().at(-1);
    if (!last?.ticks || last.jobs.length) this.open();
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

  /** The time of this round: what it was on pause doesn't exist in it. */
  private clock(at = performance.now()): number {
    return at - (this.rounds().at(-1)?.rested ?? 0);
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
   * right after changes together with it. A `silent` one leaves nothing at all moving, not even
   * the ring. The box is the one that hangs, unless a `job` comes down by itself.
   */
  async mainWorks({
    ms,
    note,
    job,
    silent = false,
    along,
  }: {
    ms: number;
    note: string;
    job?: Job;
    silent?: boolean;
    /** What somebody else starts at the very same moment. */
    along?: () => void;
  }): Promise<MainWork> {
    if (job) this.lay(job);
    await this.scene.dropOnMain(job && this.host.box(job));
    this.alive();
    // From here on nobody answers. Until now he could, and he did.
    this.taken = true;
    this.waiting = [];
    const early = this.answered;
    await this.wait(0); // on pause the page doesn't get stuck
    this.begin();
    this.takes('main');
    this.iced.set(true);
    if (!silent) this.ring.set(ms);
    this.show('note', note);
    await painted();
    await painted();
    this.alive();
    const music = this.listenToMusic();
    along?.();
    const from = this.clock();
    this.stopsFor(ms); // <- the page stops here
    const to = this.clock();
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
    this.host.iceBreaks();
    this.add({ jobs: [{ lane: 'main', from, to }], taps });
    if (!this.rounds().at(-1)?.ticks) {
      this.add({ start: Math.min(from, ...taps.map((tap) => tap.at)) - LEAD_MS });
    }
    return { from, to, ms: to - from, taps, early, music: music() };
  }

  /** Main does what is in the box, in one go. He paints each strip: it can't be seen until later. */
  private stopsFor(ms: number): void {
    const his = this.sheetsOf('main');
    for (const { id, job } of his) {
      if (job === 'list') return this.sorted(this.host.sort(ms));
      const passes: number[] = [];
      for (const strip of this.host.fix({ picture: job, strips: STRIPS, ms: ms / his.length })) {
        this.page.paint(strip, id);
        passes.push(strip.passes);
      }
      this.did = { picture: job, passes };
    }
  }

  private sorted(list: readonly string[]): void {
    this.sheets.update((sheets) => [
      ...sheets.slice(0, -1),
      { ...sheets[sheets.length - 1], list },
    ]);
  }

  /** Something so small that nobody can tell he was busy. It leaves the bars as they were. */
  async mainDoes(load: Load, chore: () => void): Promise<void> {
    await this.scene.dropOnMain(load);
    await this.wait(0);
    chore();
    await this.scene.thaw();
    this.alive();
  }

  /**
   * The photo that hangs, one strip at a time. After each one he stops for a moment and the browser
   * brings him whatever came: a touch waits for one strip at most. Nothing gets iced, and everything
   * is drawn as often as he stops.
   */
  async mainWorksInPieces({
    ms,
    pieces,
    meanwhile,
  }: {
    ms: number;
    pieces: number;
    meanwhile: string;
  }): Promise<Sliced & { music: Music }> {
    await this.scene.dropOnMain();
    this.alive();
    this.open({ pieces });
    this.takes('main');
    this.slicing = true;
    this.show('main', meanwhile);
    await painted();
    await painted();
    this.alive();

    const music = this.listenToMusic();
    const jobs: { lane: Lane; from: number; to: number }[] = [];
    const { id, job } = this.sheets()[this.sheets().length - 1];
    let from = this.clock();
    for (const strip of this.host.fix({ picture: job as Picture, strips: pieces, ms })) {
      jobs.push({ lane: 'main', from, to: this.clock() });
      this.page.paint(strip, id);
      this.add({ jobs: [...jobs], start: jobs[0].from - LEAD_MS });
      this.scene.piece(jobs.length);
      // <- And here he looks at his tray. With 0, the timers that are due would wait for the next one.
      await this.wait(1);
      from = this.clock();
    }
    // The ones of the last piece come right after it.
    await new Promise((flushed) => setTimeout(flushed, FLUSH_MS));
    this.alive();
    this.slicing = false;
    const end = jobs[jobs.length - 1].to;
    const round = this.rounds()[this.rounds().length - 1];
    const taps = round.taps.filter((tap) => tap.at < end);
    this.add({ taps });
    return {
      pieces,
      longest: longestMs(round),
      stops: jobs.slice(1).reduce((all, { from }, i) => all + from - jobs[i].to, 0),
      waits: taps.map(waitOf),
      music: music(),
    };
  }

  /**
   * The worker takes the box. You were asked to touch main meanwhile: it counts from here. If it is
   * one that main already did, both are on the page, to be compared.
   */
  async hand(to: Helper = 'worker'): Promise<void> {
    this.alive();
    this.begin();
    if (this.sheets().every((sheet) => sheet.by)) {
      // One that a worker left halfway can't be taken from him: he gets a new one.
      const mains = this.sheetsOf('main');
      const his = mains.length ? mains : this.sheets();
      this.sheets.set([...mains, ...his.map(({ job }) => this.sheetOf(job, 'worker'))]);
    } else this.takes('worker');
    await this.scene.handToWorker(this.boxOf(this.sheetsOf('worker').map(({ job }) => job)), to);
    this.alive();
  }

  /**
   * A real worker does it, with the box in his hands (`hand`): exactly what main did, if he did
   * that one, or else about `ms` of it. Main is free: he gets to every touch right away.
   */
  async workerWorks(ms: number, who: Helper = 'worker'): Promise<WorkerWork> {
    this.alive();
    const his = this.sheetsOf('worker');
    const { ticks, taps: early } = this.rounds()[this.rounds().length - 1];
    const from = this.clock();
    this.add({ jobs: [{ lane: who, from, to: null }] });
    // With the two clocks, it had started with them.
    if (!ticks) this.add({ start: Math.min(from, ...early.map((tap) => tap.at)) - LEAD_MS });
    // Main has nothing to do but wait for your touches.
    this.scene.listen('ear');
    // The one who has a clock does it on that same thread. Anybody else is a new worker.
    const done =
      ticks && who === 'worker'
        ? await this.page.workerWorks({ picture: his[0].job as Picture, strips: STRIPS, ms })
        : await this.newWorkerDoes(his, ms);
    const to = this.clock();
    this.scene.listen(null);
    this.add({ jobs: [{ lane: who, from, to }] });
    await this.wait(0); // with the level paused, the answer waits too
    if (!done) return BROKEN;
    const { taps } = this.rounds()[this.rounds().length - 1];
    return { answer: this.answerOf(his), ms: to - from, taps };
  }

  /**
   * One for each, of the two that came: they start together, and none of them waits for the other.
   * Resolves with main's go, and with what the worker gives.
   */
  async bothWork({
    ms,
    note,
  }: {
    ms: number;
    note: string;
  }): Promise<(MainWork & { answer: Answer }) | { error: string }> {
    this.alive();
    const [first, last] = this.sheets();
    const his = { ...first, by: 'worker' as const };
    this.sheets.set([his, last]);
    await this.scene.handToWorker(this.boxOf([his.job]));
    this.alive();
    const worker = this.hires(his.job);
    // He is there with his canvas before the page stops: from then on, nobody can bring them.
    const order = this.orderFor(his, ms);
    const { picture } = order.job;
    if ((await this.asks(worker, { ...order, job: { picture, passes: [] } })) === null) {
      this.fires(worker);
      return BROKEN;
    }
    let from = 0;
    let doing: Promise<number | null> | undefined;
    const along = () => {
      from = this.clock();
      doing = this.asks(worker, { ...order, canvas: order.canvas && 'same' }, his);
    };
    const main = await this.mainWorks({ job: last.job, ms, note, along });
    const took = await doing;
    this.fires(worker);
    if (typeof took !== 'number') {
      // His own is done anyway: he doesn't keep it over his head while you choose again.
      await this.scene.thaw();
      return BROKEN;
    }
    const { jobs } = this.rounds()[this.rounds().length - 1];
    this.add({ jobs: [...jobs, { lane: 'worker', from, to: from + took }] });
    return { ...main, answer: this.answerOf([his]) };
  }

  /** A worker that comes just for this, and is over with it. False if he broke. */
  private async newWorkerDoes(sheets: readonly Sheet[], ms: number): Promise<boolean> {
    const worker = this.hires(sheets[0].job);
    let done = true;
    if (sheets[0].job === 'list') done = await this.asksToSort(worker, ms);
    else {
      for (const sheet of sheets) {
        const order = this.orderFor(sheet, ms / sheets.length);
        done &&= (await this.asks(worker, order, sheet)) !== null;
      }
    }
    this.fires(worker);
    return done;
  }

  private hires(job: Job): WorkerLike {
    const worker = this.host.newWorker(job);
    this.owned.add(worker);
    return worker;
  }

  private fires(worker: WorkerLike): void {
    worker.terminate();
    this.owned.delete(worker);
  }

  private orderFor({ id, job }: Sheet, ms: number): PhotoOrder {
    const picture = job as Picture;
    const how = this.did?.picture === job ? { passes: this.did.passes } : { strips: STRIPS, ms };
    return { job: { picture, ...how }, canvas: this.host.page.lend(id) };
  }

  /** Resolves with how long it took him, or null if he broke. */
  private asks(worker: WorkerLike, order: PhotoOrder, sheet?: Sheet): Promise<number | null> {
    return new Promise((resolve) => {
      worker.onerror = (event) => {
        event.preventDefault();
        resolve(null);
      };
      worker.onmessage = ({ data }: MessageEvent<PhotoReport>) => {
        if (data.type === 'done') {
          if (sheet && data.painted) this.host.page.keep(data.painted, sheet.id);
          resolve(data.ms);
        } else if (sheet) this.host.page.paint(data.strip, sheet.id);
      };
      const { canvas } = order;
      worker.postMessage(order, canvas && canvas !== 'same' ? [canvas] : []);
    });
  }

  private asksToSort(worker: WorkerLike, ms: number): Promise<boolean> {
    return new Promise((resolve) => {
      worker.onerror = (event) => {
        event.preventDefault();
        resolve(false);
      };
      worker.onmessage = ({ data }: MessageEvent<ChoreReport>) => {
        if (data.type !== 'done') return;
        this.sorted(data.first ?? []);
        resolve(true);
      };
      worker.postMessage({ id: 1, type: 'sort', ms } satisfies ChoreOrder);
    });
  }

  /** What was in the box, to be handed over now that it is done. */
  private answerOf(sheets: readonly Sheet[]): Answer {
    const id = sheets[0].id;
    const list = this.sheets().find((sheet) => sheet.id === id)?.list;
    if (list) return { list };
    const { print, second } = this.boxOf(sheets.map(({ job }) => job));
    return { print: print!, second };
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
    if (ticks) this.add({ ticks: { ...ticks, [lane]: [...ticks[lane], this.clock(at)] } });
  }

  /**
   * The longest that one of them went without a tick, with somebody at a box. Null if a pause is
   * what stopped them.
   */
  silence(): number | null {
    const round = this.rounds().at(-1);
    return !round || round.spoiled ? null : silentMs(round);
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
    const tap = { at: this.clock(at), handled: this.clock(handled), spot };
    if (this.taken) {
      this.waiting.push(tap);
      return;
    }
    const same = this.choices().find((choice) => choice.byTouch);
    if (same) this.choose(same.id);
    this.answered++;
    if (!this.rounds().length) this.open();
    const { jobs, taps, ticks } = this.rounds()[this.rounds().length - 1];
    // Once the box is done the round is over, and what it left on the screen is being told.
    if (ticks || (!this.slicing && jobs.some((job) => job.to !== null))) return;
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
  reached(): boolean {
    return this.host.reached();
  }

  reach(): void {
    this.alive();
    this.host.reach();
  }

  erred(): boolean {
    return this.host.erred();
  }

  has(star: StarId): boolean {
    return this.host.has(star);
  }

  get last(): Mark | null {
    return this.host.last;
  }

  leaveMark(mark: number): void {
    this.alive();
    this.host.leaveMark(mark);
  }

  win(star: StarId): void {
    this.alive();
    if (!this.has(star)) this.host.win(star);
  }

  /**
   * Something is about to be asked, for these stars. The ones that were won before are won; and with
   * `misses` from another day, the ones for the first answer aren't there.
   */
  playsFor(stars: readonly StarId[], misses = 0): void {
    this.misses = misses;
    this.missed.set(null);
    const late = (star: StarId) => misses > 0 && FIRST_TIME.has(star);
    this.stakes.set(stars.filter((star) => !this.has(star) && !late(star)));
  }

  /** It was wrong, and what came of it was seen. Nothing is lost: it just isn't the first time any more. */
  miss(): void {
    this.misses++;
    this.host.err();
    this.missed.set(this.stakes().find((star) => FIRST_TIME.has(star)) ?? null);
    this.stakes.update((stars) => stars.filter((star) => !FIRST_TIME.has(star)));
  }

  /** It was right: the stars that were at stake are won. */
  hit(): void {
    this.stakes().forEach((star) => this.win(star));
    this.missed.set(null);
    this.stakes.set([]);
  }

  /** What main says when it is right: the first time has a word of its own. */
  bravo(text: string): string {
    return `${this.misses ? '¡Ahora sí!' : '¡A la primera!'} ${text}`;
  }

  mood(mood: Mood): void {
    this.alive();
    this.host.mood(mood);
  }

  /** The level is over, and its stamp says what is left of it. If it was won now, there is a party. */
  stamp(words: Seal['words'], fresh: boolean): void {
    this.alive();
    this.seal.set({ words, fresh });
    if (fresh) this.cheer();
  }

  /** Once the way on is drawn: on a slow phone, all of it in the same frame is a long one. */
  private cheer(): void {
    void this.run(async () => {
      await painted();
      this.alive();
      this.host.cheer();
    });
  }

  pause(): void {
    if (this.paused() || this.over) return;
    this.paused.set(true);
    this.pausedAt = performance.now();
    const round = this.rounds().at(-1);
    if (round?.ticks && round.jobs.some((job) => job.to === null)) this.add({ spoiled: true });
    this.pace.pause();
    this.calls.pause();
    this.host.scene.pause(true);
    this.host.page.pause(true);
  }

  /** With `again`, the line that was being read gets all its time back. */
  resume(again = false): void {
    if (!this.paused() || this.over) return;
    this.paused.set(false);
    const round = this.rounds().at(-1);
    // Whatever stopped with the level didn't notice. A worker did not stop.
    if (this.slicing || (round?.ticks && !round.spoiled)) {
      this.add({ rested: (round?.rested ?? 0) + performance.now() - this.pausedAt });
    }
    this.host.scene.pause(false);
    this.host.page.pause(false);
    this.pace.resume(again);
    this.calls.resume();
  }

  private alive(): void {
    if (this.over) throw new Over();
  }
}
