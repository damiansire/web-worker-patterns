import type { Strip } from '../../../../core/domain/workers/photo.worker.logic';

/** What moves in the page of "Lo que no se congela". One of them is main's. */
export type Thing = 'clock' | 'fan' | 'strip';

/**
 * What a script can do with the "tu página" window. The window is a component
 * (`level-page.component.ts`); the tests of the scripts bring their own. The two clocks tell
 * every tick to the level (`LevelPlay.tick`).
 */
export interface PageParts {
  /** Main puts a strip in the last photo, if there are photos in it. */
  paint(strip: Strip): void;
  /**
   * The last photo, for a worker to paint on it. Null if there is none, or if the browser can't
   * lend it: then he has to send the strips.
   */
  lend(): OffscreenCanvas | null;
  /**
   * Whether the worker is there with his clock. If he couldn't start, asking again tries with
   * another one.
   */
  workerReady(): Promise<boolean>;
  /** Main and the worker start lighting their lamps, both from zero and at the same time. */
  startLamps(): void;
  /** Whether the worker paints his own row. If the browser can't do that, main does it for him. */
  readonly workerPaints: boolean;
  /** Main writes the title of the page. */
  retitle(title: string): void;
  /** The worker is asked to do it, for real. Resolves with the error he runs into. */
  workerRetitles(title: string): Promise<string>;
  /** The "cargando" sign turns, moved by main with JavaScript or by the browser with CSS. */
  spin(by: 'main' | 'css' | null): void;
  /** It is known by now who moves this thing: his face goes under it. */
  credit(thing: Thing, by: 'main' | 'compositor'): void;
  /** What was bet was already answered: its mark goes away. */
  forgetBet(): void;
  /** Whether the strip was slid while the page was iced, the last time it was. */
  slid(): boolean;
  /** Everything that moves in it stops where it is, or goes on. */
  pause(on: boolean): void;
}
