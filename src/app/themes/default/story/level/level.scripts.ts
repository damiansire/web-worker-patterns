import { ScriptedScene } from '../story.levels';
import { LevelScript } from './level.beats';
import { counter } from './level.counter';
import { fan } from './level.fan';
import { prologue } from './level.prologue';
import { queue } from './level.queue';

export { playLevel, type Way } from './level.beats';

/** What happens in each level. A new one for every go: they remember what was measured in it. */
export const LEVEL_SCRIPTS: Readonly<Record<ScriptedScene, () => LevelScript>> = {
  prologue,
  counter,
  queue,
  fan,
};
