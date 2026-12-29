import { signal } from '@angular/core';
import type { Scene, SceneTouch } from '../scene/scene';
import { IntroStepId } from '../story.levels';
import { createPace } from '../story.pace';
import type { IntroProps, Point } from './intro.props';

/** Something you can answer main. */
export interface Reply {
  id: 'thread' | 'code' | 'heart';
  label: string;
}

/** Something the player may do while the talk goes on. */
export interface Chance {
  readonly taken: boolean;
  readonly when: Promise<void>;
}

/** What the talk needs from the screen. */
export interface IntroHost {
  scene: Scene;
  props: IntroProps;
  /** The player did the cards of "Un minuto": main can talk about them. */
  didCards: boolean;
  /** A step was told until its end. */
  finished: (step: IntroStepId) => void;
  /** The name of the first step that was jumped over. */
  missing: () => string | null;
  /** Where the answers are given, on the screen: what the player hands over comes out of there. */
  hand: () => Point;
}

/** The step was left: whatever its script was about to do doesn't happen. */
class Over extends Error {}

/**
 * The talk with main: what is on the screen (as signals) and what its script can do. The script reads
 * as a play. The talk goes on without the player: what they can answer is a `Chance`, never a wait.
 */
export class IntroPlay {
  readonly step = signal<IntroStepId>('hello');
  readonly line = signal('');
  readonly before = signal('');
  /** The line is up just for the time it takes to read it: a tap moves on. */
  readonly reading = signal(false);
  readonly reply = signal<Reply | null>(null);
  /** What is on the screen goes slower than it is. */
  readonly slow = signal(false);
  readonly paused = signal(false);
  /** Everything was said. */
  readonly told = signal(false);

  private readonly pace = createPace();
  private over = false;
  private answer: (() => void) | null = null;

  constructor(private readonly host: IntroHost) {}

  /** Plays a script until it ends, or until the step is left. */
  async run(script: (play: IntroPlay) => Promise<void>): Promise<void> {
    try {
      await script(this);
    } catch (error) {
      if (!(error instanceof Over)) throw error;
    }
  }

  end(): void {
    this.over = true;
    this.pace.stop();
  }

  get scene(): Scene {
    this.alive();
    return this.host.scene;
  }

  get props(): IntroProps {
    this.alive();
    return this.host.props;
  }

  get didCards(): boolean {
    return this.host.didCards;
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
  /** Main says a line, and there is time to read it. It is over before if `until` happens. */
  async say(text: string, until?: Chance): Promise<void> {
    this.show(text);
    this.reading.set(true);
    await sooner(this.pace.read(text), until);
    this.alive();
    this.reading.set(false);
  }

  /** A line that is there while something else goes on. */
  show(text: string): void {
    this.alive();
    this.reading.set(false);
    const last = this.line();
    if (last === text) return;
    this.before.set(last);
    this.line.set(text);
  }

  async wait(ms: number, until?: Chance): Promise<void> {
    this.alive();
    await sooner(this.pace.wait(ms), until);
    this.alive();
  }

  /** Puts an answer on the screen. It stays there until it is given or `withdraw`n. */
  offer(reply: Reply): Chance {
    this.alive();
    this.reply.set(reply);
    let taken = false;
    const when = new Promise<void>((resolve) => {
      this.answer = () => {
        taken = true;
        resolve();
      };
    });
    return {
      get taken() {
        return taken;
      },
      when,
    };
  }

  withdraw(): void {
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

  /** The heart that the player gave goes to his tray. */
  async handOver(): Promise<void> {
    await this.props.fall(this.host.hand());
    this.alive();
  }

  /** The line was read already. */
  skip(): void {
    this.resume();
    this.pace.skip();
  }

  /** Somebody lives behind the door. */
  onTouch({ who }: SceneTouch): void {
    if (who === 'door' && !this.over) this.props.peek(true);
  }

  // ── Stopping ──
  pause(): void {
    if (this.paused() || this.over) return;
    this.paused.set(true);
    this.pace.pause();
    this.host.scene.pause(true);
  }

  /** Goes on. After looking at something else (`again`), the line has all its time to be read. */
  resume(again = false): void {
    if (!this.paused() || this.over) return;
    this.paused.set(false);
    this.host.scene.pause(false);
    this.pace.resume(again);
  }

  private alive(): void {
    if (this.over) throw new Over();
  }
}

/** Until that is over, or before if the player does it. */
const sooner = (what: Promise<void>, until?: Chance): Promise<void> =>
  until ? Promise.race([what, until.when]) : what;
