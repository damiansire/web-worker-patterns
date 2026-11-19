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
  // La portada presenta el curso; cada ejemplo es un nivel (los que no tienen
  // escena todavía se abren en su versión clásica).
  home: () => import('./story/story-home.component').then((m) => m.StoryHomeComponent),
  exampleLayout: () => import('./story/story-level.component').then((m) => m.StoryLevelComponent),
};
