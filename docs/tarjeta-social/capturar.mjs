// Regenera public/tarjeta-social.jpg: la portada del curso, a 1200x630 (la medida
// de og:image). Se captura en vez de dibujarse para que la tarjeta sea la app tal
// cual; tarjeta.css solo saca lo que en una miniatura es ruido.
//
//   npm start -- --port 4204
//   node docs/tarjeta-social/capturar.mjs [url] [salida.jpg]
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const url = process.argv[2] ?? 'http://localhost:4204/t/default';
const output = process.argv[3] ?? join(here, '../../public/tarjeta-social.jpg');
const css = readFileSync(join(here, 'tarjeta.css'), 'utf8');

/** Espera a que la tipografía esté cargada: sin ella el título se captura en la de reserva. */
const fontsReady = (page) => page.evaluate(() => document.fonts.ready.then(() => undefined));

const browser = await chromium.launch();
try {
  // Sin service workers: el coi-serviceworker recarga la página para aislarla y
  // la recarga puede caer en el medio de la captura. La portada no necesita aislamiento.
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
    serviceWorkers: 'block',
  });
  // Que la captura no cuente como una visita.
  await page.route(/goatcounter/, (route) => route.abort());
  await page.goto(url);

  // La portada con main ya dibujado en su escenario.
  await page.locator('.hm .jh-svg').waitFor({ timeout: 20000 });
  await fontsReady(page);

  await page.addStyleTag({ content: css });
  // La escena se vuelve a encuadrar con el tamaño nuevo de su tarjeta.
  await page.waitForTimeout(1500);
  await page.screenshot({ path: output, type: 'jpeg', quality: 90 });
  console.log(`Listo: ${output}`);
} finally {
  await browser.close();
}
