import {
  DOCUMENT,
  EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  provideEnvironmentInitializer,
} from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import {
  countedPath,
  firstPageReferrer,
  pageViewHitUrl,
  REFERRER_HANDOFF_KEY,
  RELOADING_MARK,
  reloadPending,
  shouldCountPageView,
} from './page-view.logic';

/**
 * Cuenta una visita por cada pantalla a la que se llega (la app es una SPA: sin
 * esto solo se contaría la carga inicial). Fuera del sitio publicado no hace nada.
 */
export function providePageViewAnalytics(): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideEnvironmentInitializer(() => {
      const document = inject(DOCUMENT);
      const window = document.defaultView;
      if (
        !window?.navigator.sendBeacon ||
        !shouldCountPageView({
          hostname: window.location.hostname,
          prerender: (document.visibilityState as string) === 'prerender',
        })
      ) {
        return;
      }

      // Primera visita: todavía sin aislar, el coi-serviceworker va a recargar la
      // página apenas tome el control (public/coi-serviceworker.js). Se cuenta la
      // carga ya aislada; el referrer original lo guarda ese script antes de
      // recargar (REFERRER_HANDOFF_KEY).
      const canBe = window.isSecureContext && 'serviceWorker' in window.navigator;
      if (
        reloadPending({
          isolated: window.crossOriginIsolated,
          canBe,
          controlled: canBe && !!window.navigator.serviceWorker.controller,
          reloading: document.documentElement.hasAttribute(RELOADING_MARK),
        })
      ) {
        return;
      }

      let handedOff: string | null = null;
      try {
        handedOff = window.sessionStorage.getItem(REFERRER_HANDOFF_KEY);
        window.sessionStorage.removeItem(REFERRER_HANDOFF_KEY);
      } catch {
        // Sin almacenamiento: se usa el referrer del documento.
      }
      let referrer = firstPageReferrer(document.referrer, handedOff, window.location.hostname);

      inject(Router)
        .events.pipe(filter((e) => e instanceof NavigationEnd))
        .subscribe(() => {
          const url = pageViewHitUrl({
            path: countedPath(
              window.location.pathname + window.location.search,
              window.navigator.webdriver,
            ),
            title: document.title,
            referrer,
            screenWidth: window.screen.width,
          });
          referrer = '';
          try {
            window.navigator.sendBeacon(url);
          } catch {
            // Contar es un extra: si el navegador lo bloquea, la app sigue igual.
          }
        });
    }),
  ]);
}
