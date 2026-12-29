import { ThemePack } from '../../theming/theme.types';

/**
 * Theme `default`: "papel y tinta". Un curso que se juega: papel crema, todo en
 * monoespaciada, piezas con borde de tinta y sombra dura, y main y los workers
 * como personajes. Los tokens están en `styles/_tokens.scss`.
 */
export const DEFAULT_THEME: ThemePack = {
  id: 'default',
  label: 'Default',
  shell: () => import('./shell/default-shell.component').then((m) => m.DefaultShellComponent),
  // The home introduces the course; every example is a level (the ones without a
  // scene open as lessons).
  // The other three are pieces of the home that are also of other screens, each in its own file. If
  // they aren't asked for here, they are only found once others have come, and that is one more wait.
  home: () =>
    Promise.all([
      import('./story/story-home.component'),
      import('./story/scene/scene'),
      import('./story/scene/scene.physics'),
      import('./story/story.taps'),
    ]).then(([m]) => m.StoryHomeComponent),
  exampleLayout: () => import('./story/story-level.component').then((m) => m.StoryLevelComponent),
  example: (id) => import('./story/story.screens').then((m) => m.exampleFor(id)),
  trial: () => import('./story/trial/story-trial.component').then((m) => m.StoryTrialComponent),
};
