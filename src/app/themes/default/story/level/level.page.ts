import type { PageChange } from '../../../../core/domain/workers/lamps.worker.logic';
import type { PhotoJob, Strip } from '../../../../core/domain/workers/photo.worker.logic';

/** What moves in the page of "Lo que no se congela". One of them is main's. */
export type Thing = 'clock' | 'fan' | 'strip';

/** How the clock and the fan are moved: main on every frame, or the browser by itself. */
export type Movers = Readonly<Record<'clock' | 'fan', 'JavaScript' | 'CSS'>>;

/**
 * What an animation of CSS can change. With `transform` and `opacity` what was painted is enough,
 * and the compositor does it; the other two are laid out and painted again, by main.
 */
export type Animated = 'width' | 'left' | 'transform' | 'opacity';

/** What can't stop: the "cargando" sign, that turns, or a heart, that beats. */
export type Restless = 'sign' | 'heart';

/**
 * What a script can do with the "tu página" window. The window is a component
 * (`level-page.component.ts`); the tests of the scripts bring their own. The two clocks tell
 * every tick to the level (`LevelPlay.tick`).
 */
export interface PageParts {
  /** Main puts a strip in the photo of that sheet. */
  paint(strip: Strip, sheet: number): void;
  /**
   * That photo, for a worker to paint on it. Null if the browser can't lend it: then he has to
   * send the strips.
   */
  lend(sheet: number): OffscreenCanvas | null;
  /** What a worker painted on that photo stays there when he goes. */
  keep(painted: readonly Strip[], sheet: number): void;
  /**
   * Whether the worker is there with his clock. If he couldn't start, asking again tries with
   * another one.
   */
  workerReady(): Promise<boolean>;
  /** Main and the worker start lighting their lamps, both from zero and at the same time. */
  startLamps(): void;
  /** Whether the worker paints his own row. If the browser can't do that, main does it for him. */
  readonly workerPaints: boolean;
  /** The one who has the clock does a heavy job too, on that same thread. False if he broke. */
  workerWorks(job: PhotoJob): Promise<boolean>;
  /** Main changes something of the page. */
  change(what: PageChange): void;
  /** The worker is asked to do it, for real. Resolves with the error he runs into. */
  workerChanges(what: PageChange): Promise<string>;
  /** What can't stop is moved by main with JavaScript, or by the browser with CSS. */
  spin(by: 'main' | 'css' | null, what?: Restless): void;
  /** The clock and the fan are moved like this, and it is written under them. */
  drive(movers: Movers): void;
  /** Two bars that fill up, both with CSS: what changes in each one is its name. */
  load(bars: readonly Animated[]): void;
  /** It is known by now who moves this thing: his face goes under it. */
  credit(thing: Thing, by: 'main' | 'compositor'): void;
  /** What was bet was already answered: its mark goes away. */
  forgetBet(): void;
  /** Whether the strip was slid while the page was iced, the last time it was. */
  slid(): boolean;
  /** Everything that moves in it stops where it is, or goes on. */
  pause(on: boolean): void;
}
