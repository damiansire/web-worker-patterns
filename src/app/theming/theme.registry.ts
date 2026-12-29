import { Provider } from '@angular/core';
import { THEME_REGISTRY } from './theme.tokens';
import { ThemeId, ThemePack } from './theme.types';
import { DEFAULT_THEME } from '../themes/default/default.theme';

/**
 * The registered themes. Today only one, `default`: the story in levels with main and the
 * workers. `midnight` and `rpg` were taken out on 2026-11-08 (see the current state in
 * ARQUITECTURA-multi-theme.md). The engine is still generic: another theme is its `ThemePack`
 * here (a light one: metadata and lazy loaders) and its tokens and styles in `src/styles.scss`.
 * Before the second one, the routes (§9 there) and a shared chart (§6) have to be fixed.
 */
export const THEME_PACKS: ThemePack[] = [DEFAULT_THEME];

export function buildThemeRegistry(packs: ThemePack[] = THEME_PACKS): Map<ThemeId, ThemePack> {
  return new Map(packs.map((pack) => [pack.id, pack] as const));
}

export function provideThemeRegistry(): Provider {
  return { provide: THEME_REGISTRY, useFactory: () => buildThemeRegistry() };
}
