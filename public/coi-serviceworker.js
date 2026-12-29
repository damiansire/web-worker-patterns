/*
 * coi-serviceworker: habilita cross-origin isolation (crossOriginIsolated === true)
 * en hosts que NO permiten mandar cabeceras de respuesta propias — el caso de
 * GitHub Pages. Sin esto, el ejemplo 12 (SharedArrayBuffer + Atomics) no puede
 * correr en el demo desplegado porque el documento no queda aislado.
 *
 * Cómo funciona: registra un Service Worker que intercepta cada fetch same-origin
 * y le vuelve a agregar `Cross-Origin-Opener-Policy: same-origin` y
 * `Cross-Origin-Embedder-Policy: require-corp` a la respuesta. En la primera
 * visita hace UNA recarga controlada para que el documento ya venga aislado.
 *
 * Técnica de dominio público popularizada por gzuidhof/coi-serviceworker (MIT);
 * reimplementada acá, autocontenida, sin dependencias.
 */

if (typeof window === 'undefined') {
  // ── Contexto Service Worker ──
  const GOATCOUNTER_HOST = 'web-worker-patterns.goatcounter.com';

  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

  self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'deregister') {
      self.registration
        .unregister()
        .then(() => self.clients.matchAll())
        .then((clients) => clients.forEach((client) => client.navigate(client.url)));
    }
  });

  self.addEventListener('fetch', (event) => {
    const request = event.request;
    // No tocamos navegaciones cache-only ni requests que no sean GET.
    if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') {
      return;
    }

    // Conteo de visitas (src/app/core/analytics/page-view.logic.ts): GoatCounter
    // responde sin cabecera CORP, así que con COEP require-corp el navegador
    // bloquearía la respuesta y ensuciaría la consola en cada visita. El hit lo
    // manda el SW (su contexto no tiene COEP) en segundo plano, y a la página le
    // contesta enseguida un 204 propio: nunca espera a GoatCounter.
    if (new URL(request.url).hostname === GOATCOUNTER_HOST) {
      event.respondWith(new Response(null, { status: 204 }));
      event.waitUntil(fetch(request).catch(() => undefined));
      return;
    }

    event.respondWith(
      fetch(request)
        .then((response) => {
          // 0 = respuesta opaca (cross-origin sin CORS): no se puede leer ni
          // re-envolver, la dejamos pasar tal cual.
          if (response.status === 0) {
            return response;
          }

          const headers = new Headers(response.headers);
          headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
          headers.set('Cross-Origin-Opener-Policy', 'same-origin');

          return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers,
          });
        })
        .catch((error) => {
          // Ante un fallo de red, no rompemos la navegación: log y propagar.
          console.error('coi-serviceworker: fetch falló', error);
          throw error;
        }),
    );
  });
} else {
  // ── Contexto ventana ──
  (() => {
    if (window.crossOriginIsolated !== false) {
      // Ya aislado (o el navegador no expone el flag): nada que hacer.
      return;
    }
    if (!window.isSecureContext) {
      // Service Workers requieren contexto seguro (https o localhost).
      return;
    }
    if (!('serviceWorker' in navigator)) {
      return;
    }

    // Las recargas de abajo cambian document.referrer por el propio sitio. El
    // conteo de visitas (src/app/core/analytics/) necesita el original para saber
    // de dónde llegó la persona: lo deja en sessionStorage antes de recargar.
    try {
      if (document.referrer && new URL(document.referrer).host !== location.host) {
        sessionStorage.setItem('wwp:referrer-antes-de-aislar', document.referrer);
      }
    } catch {
      // Sin almacenamiento o referrer inválido: la visita se cuenta sin referrer.
    }

    // One reload, once the SW controls this page: from then on it comes with the headers, and
    // crossOriginIsolated is true. Any earlier, and the page would come back without them.
    let reloading = false;
    const reload = () => {
      if (reloading) return;
      reloading = true;
      // Until the reload arrives this page goes on: it isn't a visit to be counted
      // (RELOADING_MARK, in src/app/core/analytics/page-view.logic.ts).
      document.documentElement.setAttribute('data-reloading', '');
      window.location.reload();
    };
    // On the first visit, the SW takes the page as soon as it is active (`clients.claim`).
    navigator.serviceWorker.addEventListener('controllerchange', reload);

    navigator.serviceWorker
      .register(window.document.currentScript.src, {
        scope: window.document.currentScript.src.substring(
          0,
          window.document.currentScript.src.lastIndexOf('/') + 1,
        ),
      })
      .then((registration) => {
        // It was here from before and doesn't control this page, as after a forced reload: nobody is
        // going to tell. No loop: after reloading, `controller` is there.
        if (registration.active && !navigator.serviceWorker.controller) reload();
      })
      .catch((error) => console.error('coi-serviceworker: registro falló', error));
  })();
}
