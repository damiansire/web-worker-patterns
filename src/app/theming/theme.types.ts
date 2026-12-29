import { Type } from '@angular/core';

/**
 * The theming engine (ARQUITECTURA §4).
 *
 * Themes are data: the registry (`theme.registry.ts`) is the source of truth of which ones there
 * are, and `id` is just its key. Today there is only one, `default`; another one doesn't touch
 * these types, and what it does ask for is told in the registry.
 */
export type ThemeId = string;

export interface ThemePack {
  id: ThemeId;
  label: string;

  // Componentes lazy (standalone). El host monta `shell`; las rutas
  // theme-aware montan `home` / `exampleLayout` del theme activo.
  shell: () => Promise<Type<unknown>>;
  home: () => Promise<Type<unknown>>;
  exampleLayout: () => Promise<Type<unknown>>;
  // What `exampleLayout` needs for that example, as `example` in the data of its route. The screen
  // before stays until it is here; if it can't come, nobody moves and it can be tried again.
  example?: (id: string) => Promise<unknown>;
  // Screens being tried out (`prueba/:id`): they have an address and no link to them.
  trial?: () => Promise<Type<unknown>>;

  // CSS de librería UI a inyectar SOLO cuando este theme está activo.
  stylesheets?: string[];
}
