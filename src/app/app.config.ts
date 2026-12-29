import {
  ApplicationConfig,
  isDevMode,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideTransloco } from '@jsverse/transloco';

import { routes } from './app.routes';
import { TranslocoHttpLoader } from './core/i18n/transloco-loader';
import { provideThemeRegistry } from './theming/theme.registry';
import { provideWorkerPatternTools } from './agent-tools/worker-patterns.web-mcp';
import { providePageViewAnalytics } from './core/analytics/page-view-analytics';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideThemeRegistry(),
    provideHttpClient(withFetch()),
    provideTransloco({
      config: {
        // Only one language for now (es). Another one is its code here, its JSON in public/i18n/
        // and its entry in LanguageService. That is only the text of the lessons: the rest is
        // Spanish written in the code.
        availableLangs: ['es'],
        defaultLang: 'es',
        fallbackLang: 'es',
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
      },
      loader: TranslocoHttpLoader,
    }),
    // WebMCP (experimental): tools para agentes de IA; no-op si el navegador no lo soporta.
    provideWorkerPatternTools(),
    // Conteo de visitas (GoatCounter, sin cookies); solo en damiansire.github.io.
    providePageViewAnalytics(),
  ],
};
