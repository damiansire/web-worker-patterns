// Smoke test of the published site: it has to be cross-origin isolated, which is what example 12
// (SharedArrayBuffer + Atomics) needs to run for real instead of falling back to the simulated
// backend, and then it plays that lesson.
//
// Fails (exit 1) if `crossOriginIsolated !== true`, or if two workers do not paint the whole wall on
// the same memory. It turns what the README says ("the shim makes example 12 work on Pages") into
// something measured.
//
// Uso: node scripts/test/e2e-coi.mjs [url]
//   url por defecto: el demo público en GitHub Pages.
//
// Requiere Playwright (`playwright`) instalado con el navegador chromium. El
// workflow .github/workflows/e2e-coi.yml lo instala on-demand.

import { chromium } from 'playwright';
import { paintWallWithTurns } from './shared-wall.mjs';

const url = process.argv[2] || 'https://damiansire.github.io/web-worker-patterns/';

const browser = await chromium.launch();
let failed = false;
try {
  const page = await browser.newPage();

  // Primera carga: registra el service worker (coi-serviceworker) que agrega
  // COOP/COEP client-side. En la primera visita el SW aún no controla la página.
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60_000 });

  // El shim hace UNA recarga controlada para quedar bajo el SW; le damos margen
  // y forzamos un reload para asegurar que la página final venga aislada.
  await page.waitForTimeout(3_000);
  await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
  await page.waitForTimeout(1_500);

  const isolated = await page.evaluate(() => globalThis.crossOriginIsolated === true);
  const hasSAB = await page.evaluate(() => typeof SharedArrayBuffer !== 'undefined');

  if (isolated && hasSAB) {
    console.log(`OK · crossOriginIsolated=true y SharedArrayBuffer disponible en ${url}`);
  } else {
    failed = true;
    console.error(
      `FALLO · ${url} no quedó aislado: crossOriginIsolated=${isolated}, SharedArrayBuffer=${hasSAB}. ` +
        'El ejemplo 12 correría en modo simulado. Revisá el shim coi-serviceworker y el deploy.',
    );
  }

  // Being isolated is only the condition: example 12 has to use the shared memory for real.
  const ex12 = new URL(
    't/default/example/12-shared-array-buffer',
    url.endsWith('/') ? url : url + '/',
  ).href;
  await page.goto(ex12, { waitUntil: 'networkidle', timeout: 60_000 });
  const ex12Isolated = await page.evaluate(() => globalThis.crossOriginIsolated === true);
  const wall = await paintWallWithTurns(page).catch((error) => ({ error: error.message }));

  if (ex12Isolated && wall.bricks === 24 && wall.painters === 2 && wall.workers === 2) {
    console.log('OK · ejemplo 12: dos workers pintaron los 24 ladrillos de la misma memoria');
  } else {
    failed = true;
    console.error(`FALLO · ejemplo 12: aislado=${ex12Isolated}, pared=${JSON.stringify(wall)}`);
  }
} finally {
  await browser.close();
}

process.exit(failed ? 1 : 0);
