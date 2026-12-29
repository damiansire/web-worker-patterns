import { Type } from '@angular/core';
import { findLevel } from './story.levels';
import { BUILD_ID, ONE_MORE_ID } from './story.next-step';

/** Main and his stage: asked for with whoever plays there, and not after. */
const scene = () => import('./scene/scene');
/** Each kind of screen comes in its own file: whoever plays a level doesn't download the lessons. */
const SCREENS: Readonly<Record<ScreenKind, () => Promise<Type<unknown>>>> = {
  minute: () =>
    Promise.all([import('./trial/minute.component'), scene()]).then(([m]) => m.MinuteComponent),
  intro: () =>
    Promise.all([import('./story-intro.component'), scene()]).then(([m]) => m.StoryIntroComponent),
  stage: () =>
    Promise.all([import('./story-stage.component'), scene()]).then(([m]) => m.StoryStageComponent),
  six: () =>
    Promise.all([import('./trial/six-boxes.component'), scene()]).then(
      ([m]) => m.SixBoxesComponent,
    ),
  finale: () => import('./story-finale.component').then((m) => m.StoryFinaleComponent),
  lesson: () =>
    import('../example-layout/default-example-layout.component').then(
      (m) => m.DefaultExampleLayoutComponent,
    ),
};
export type ScreenKind = 'minute' | 'intro' | 'stage' | 'six' | 'finale' | 'lesson';

/** An example, with the screen it opens on already here. */
export interface Example {
  id: string;
  screen: Type<unknown>;
}

/** A screen can have something that takes main a while to make: this makes it ahead. */
interface Prepared {
  prepare?: () => void;
}

/** The one that opens with this id: an unknown one opens as a lesson. */
export function screenOf(id: string): ScreenKind {
  if (id === ONE_MORE_ID || id === BUILD_ID) return 'finale';
  const scene = findLevel(id)?.scene;
  if (!scene) return 'lesson';
  return scene === 'minute' || scene === 'intro' || scene === 'six' ? scene : 'stage';
}

/** Its screen, and what shows it: the route asks for that one afterwards. */
export async function exampleFor(id: string): Promise<Example> {
  const [screen] = await Promise.all([SCREENS[screenOf(id)](), import('./story-level.component')]);
  return { id, screen };
}

/**
 * The same, before anybody asks for it: with a slow connection, the button that goes there would
 * take seconds to answer. Not for whoever asked the browser to save data.
 */
export async function bring(id: string | null): Promise<void> {
  const { connection } = navigator as { connection?: { saveData?: boolean } };
  if (!id || connection?.saveData) return;
  await exampleFor(id)
    .then(({ screen }) => (screen as Prepared).prepare?.())
    .catch(() => undefined); // it will be asked for again with the touch
}
