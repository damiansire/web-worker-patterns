// E2E de comportamiento: ejercita las demos en un navegador real, sobre el build de
// producción servido como en Pages. Cubre lo que un test unitario con workers falsos
// no puede ver: qué llega a PINTARSE, qué mide un worker de verdad y qué pasa cuando
// el script de un worker no carga.
//
// Cada caso nació de un bug real que los tests unitarios dejaban pasar:
//   04  el estado "CONGELADO" nunca se pintaba (cambio de estado y freeze en la misma tarea);
//       hoy es el hielo sobre la demo, y tiene que verse antes de la traba
//   04  corriendo el worker y después main, el resultado de main no se veía nunca
//   --  la lección siguiente se abría con el scroll de la anterior
//   01  salir a mitad de corrida dejaba el botón deshabilitado para siempre
//   07  "transferir" medía el arranque del worker, no el envío del buffer
//   08  la otra pestaña era un dibujo: ahora es una de verdad, con el mismo worker
//   12  un solo worker sumaba y nadie pisaba a nadie: ahora son dos sobre la misma memoria
//   13  con el worker caído no había fallback: la demo quedaba sin resultado
//   --  con localStorage bloqueado la app no arrancaba
//
// Uso: node scripts/test/e2e-demos.mjs [distDir]

import { chromium } from 'playwright';
import { serveDist } from './serve-dist.mjs';

const site = await serveDist('e2e-demos', process.argv[2]);
const browser = await chromium.launch();
const results = [];

async function openExample(page, id) {
  await page.goto(site.url(`t/default/example/${id}`), { waitUntil: 'load', timeout: 60_000 });
  // coi-serviceworker recarga la página una vez para quedar bajo el SW.
  await page.waitForTimeout(1_500);
  await page.waitForLoadState('load');
  await page.waitForSelector('article h1', { timeout: 10_000 });
}

async function check(name, run, contextOptions = {}) {
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  try {
    const detail = await run(page);
    results.push({ name, ok: true });
    console.log(`✓ ${name}${detail ? `\n    ${detail}` : ''}`);
  } catch (error) {
    results.push({ name, ok: false });
    console.log(`✗ ${name}\n    ${String(error.message ?? error).split('\n')[0]}`);
  } finally {
    await context.close();
  }
}

// Con el service worker activo, los pedidos los hace el SW y `page.route` no los ve.
// Los casos que interceptan red corren sin él.
const SIN_SERVICE_WORKER = { serviceWorkers: 'block' };

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

await check('04 · el hielo se ve antes de que main se trabe', async (page) => {
  await openExample(page, '04-offloading-computation');
  await page.evaluate(() => {
    const probe = { icedAt: null, renderedAt: null, longTasks: [] };
    window.__probe = probe;
    new MutationObserver(() => {
      const ice = document.querySelector('.e-demo.pp-iced');
      if (probe.icedAt !== null || !ice) return;
      probe.icedAt = performance.now();
      // Un ResizeObserver recién enganchado avisa en el próximo "update the rendering",
      // después de los rAF y del layout y justo antes del pintado. Sirve de testigo de
      // que el navegador llegó a renderizar con el estado nuevo. Un rAF no sirve: si el
      // cambio de estado ocurre dentro de la fase de rAF, el rAF testigo cae en el
      // frame siguiente aunque este frame sí se pinte.
      new ResizeObserver(() => {
        probe.renderedAt ??= performance.now();
      }).observe(ice);
    }).observe(document.body, { subtree: true, attributeFilter: ['class'] });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        probe.longTasks.push({ start: entry.startTime, duration: entry.duration });
      }
    }).observe({ entryTypes: ['longtask'] });
  });

  await page.getByRole('button', { name: 'Que la haga main' }).click();
  await page.waitForFunction(() => window.__probe.longTasks.some((t) => t.duration > 400), {
    timeout: 30_000,
  });

  const probe = await page.evaluate(() => window.__probe);
  const freeze = probe.longTasks.reduce((a, b) => (b.duration > a.duration ? b : a));
  assert(probe.icedAt !== null, 'el hielo nunca apareció en el DOM');
  assert(
    probe.icedAt < freeze.start,
    `el hielo entró al DOM en ${probe.icedAt.toFixed(0)}ms, DESPUÉS de que arrancó ` +
      `la traba (${freeze.start.toFixed(0)}ms): nunca se vio`,
  );
  assert(
    probe.renderedAt !== null && probe.renderedAt <= freeze.start,
    'el navegador no llegó a renderizar entre el hielo y la traba',
  );
  assert(freeze.duration < 2500, `la traba duró ${freeze.duration.toFixed(0)}ms: es mucho`);
  return `traba de ${freeze.duration.toFixed(0)}ms, renderizado ${(freeze.start - probe.renderedAt).toFixed(0)}ms antes`;
});

await check('04 · el resultado del worker y el de main quedan los dos a la vista', async (page) => {
  await openExample(page, '04-offloading-computation');
  const [main, worker] = [0, 1].map((row) => page.locator('default-lesson-strip').nth(row));
  const time = (row) => row.getByText(/^[\d,]+\s(s|ms)$/);
  await page.getByRole('button', { name: 'Que la haga el worker' }).click();
  await time(worker).waitFor({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Que la haga main' }).click();
  await time(main).waitFor({ timeout: 30_000 });
  assert(await time(worker).isVisible(), 'se perdió el resultado del worker');
  // The mission of the lesson ticks itself, and the way on takes the place of "Saltearla".
  await page.getByRole('link', { name: /^Seguir:/ }).waitFor({ timeout: 10_000 });
  return `main ${await time(main).innerText()} · worker ${await time(worker).innerText()}`;
});

await check(
  'app · la lección siguiente se abre desde arriba',
  async (page) => {
    await openExample(page, '03-basic-communication');
    const next = page.getByRole('link', { name: /^Saltearla/ });
    await page.evaluate(() => document.querySelector('.sh-main').scrollTo(0, 120));
    const scrolled = () => page.evaluate(() => document.querySelector('.sh-main').scrollTop);
    assert((await scrolled()) > 0, 'precondición: la lección tendría que tener scroll');
    await next.click();
    await page.waitForURL((url) => !url.pathname.includes('/03-'));
    await page.waitForTimeout(500);
    assert((await scrolled()) === 0, 'la lección nueva quedó con el scroll de la anterior');
  },
  // A phone: on a bigger screen the whole lesson is in sight and there is nothing to scroll.
  { viewport: { width: 390, height: 700 } },
);

await check('intro · la charla con main sigue sola con cada respuesta', async (page) => {
  await openExample(page, 'conoce-a-main');
  const step = (id) => page.waitForSelector(`.in[data-step="${id}"]`, { timeout: 20_000 });
  await step('hello');
  for (const next of ['code', 'loop', 'paint', 'input', 'freeze', 'recap']) {
    await page.locator('.in-reply').first().click();
    await step(next);
    await page.waitForTimeout(150);
  }
  assert(await page.getByRole('link', { name: /^Seguir:/ }).isVisible(), 'falta la salida');
});

await check('niveles · la charla va de la pregunta a la explicación de main', async (page) => {
  await openExample(page, 'prologo');
  const reply = (name) => page.getByRole('button', { name });
  await reply('Hacelo vos, main').click();
  await page.waitForSelector('.pp-bubble--ice', { timeout: 20_000 });
  // The worst path doesn't clear the level: main asks for the other one.
  await page.waitForSelector('text=Probá con un worker', { timeout: 60_000 });
  await reply('Que lo haga un worker').click();
  await reply('¿Y por qué con el worker no te congelaste?').click({ timeout: 60_000 });
  // The new replies are drawn right after the click, not during it: wait for them.
  await page.getByRole('link', { name: /^Siguiente:/ }).waitFor({ timeout: 10_000 });
  await reply(/^Otra vez/).waitFor({ timeout: 10_000 });
});

await check('01 · salir a mitad de corrida no deja el nivel trabado', async (page) => {
  await openExample(page, '01-setinterval-counter');
  const run = page.getByRole('button', { name: 'Que los marque un worker' });
  await run.click();
  await page.waitForTimeout(700); // la corrida dura 2,5s: salimos en el medio
  assert(await run.isDisabled(), 'precondición: el botón debería estar deshabilitado en vuelo');

  // Se sale por el logo de la barra de arriba, que lleva a la portada.
  await page.getByRole('link', { name: 'Web Worker Patterns', exact: true }).click();
  await page.waitForURL((url) => !url.pathname.includes('/example/'));
  await page.goBack();
  await page.waitForSelector('article h1');

  const again = page.getByRole('button', { name: 'Que los marque un worker' });
  assert(await again.isEnabled(), 'al volver, la respuesta sigue deshabilitada');
});

await check('07 · darla ocupa a main menos que copiarla', async (page) => {
  await openExample(page, '07-transferable-objects');
  /** Who has the box: main first, and then the worker. */
  const see = (boxes) =>
    page.waitForFunction(
      (want) => [...document.querySelectorAll('.b-box')].map((b) => b.innerText).join() === want,
      boxes,
      { timeout: 10_000 },
    );
  /** What main took to send it that way, in ms: "15 ms", "0,04 ms" or "0,2 s". */
  const send = async (row, way) => {
    await page.getByRole('button', { name: way, exact: true }).click();
    const bar = page.locator('default-lesson-bar').nth(row);
    const text = await bar.getByText(/^[\d,]+\s(s|ms)$/).innerText({ timeout: 30_000 });
    return Number(text.replace(/[^\d,]/g, '').replace(',', '.')) * (text.endsWith('ms') ? 1 : 1000);
  };

  // First the one that gives it, with the worker just born: it is the case that used to measure
  // the start of the worker, and came out as slow as copying.
  const give = await send(1, 'Darla');
  await see('0 MB,64 MB');
  const copy = await send(0, 'Copiarla');
  await see('64 MB,64 MB');
  assert(give < copy, `darla (${give}ms) no ocupó a main menos que copiarla (${copy}ms)`);
  return `darla ${give}ms · copiarla ${copy}ms (64 MB)`;
});

await check('08 · lo que sumás en una pestaña se ve en la otra', async (page) => {
  await openExample(page, '08-shared-worker');
  const opened = page.context().waitForEvent('page');
  await page.getByRole('link', { name: 'Abrir otra pestaña' }).click();
  const other = await opened;
  const count = (tab) => tab.locator('output.s-n');
  await count(other).waitFor({ timeout: 20_000 });
  const before = Number(await count(page).innerText());
  await other.getByRole('button', { name: '+1', exact: true }).click();
  await count(page)
    .getByText(String(before + 1), { exact: true })
    .waitFor({ timeout: 10_000 });
  await page.getByRole('button', { name: '+1', exact: true }).first().click();
  await count(other)
    .getByText(String(before + 2), { exact: true })
    .waitFor({ timeout: 10_000 });
});

await check(
  '12 · dos workers pintan la misma memoria y, con turnos, no queda nada',
  async (page) => {
    await openExample(page, '12-shared-array-buffer');
    assert(await page.evaluate(() => crossOriginIsolated), 'la página no puede compartir memoria');
    await page.getByRole('button', { name: 'Con turnos' }).click();
    await page.waitForSelector('text=24 de 24', { timeout: 30_000 });
    const painters = await page.locator('.w-wall b').allInnerTexts();
    assert(painters.length === 24, `hay ${painters.length} manos de pintura en 24 ladrillos`);
    assert(new Set(painters).size === 2, 'pintó uno solo');
    assert(page.workers().length === 2, `hay ${page.workers().length} workers, y no 2`);
  },
);

await check(
  '13 · si el worker no carga, degrada al main con el mismo resultado',
  async (page) => {
    await openExample(page, '13-graceful-degradation');
    // El script del worker no llega (deploy viejo, CSP, red): `typeof Worker` sigue en true.
    let blocked = 0;
    await page.route(/\/worker-[^/]+\.js$/, (route) => {
      blocked += 1;
      return route.abort();
    });
    const found = page.locator('.f-run > span');
    await page.getByRole('button', { name: 'Contar los primos' }).click();
    await found
      .nth(1)
      .getByText(/primos/)
      .waitFor({ timeout: 30_000 });
    assert((await found.first().innerText()) === '', 'el worker contestó, y no tendría que andar');
    // Sin esto el caso pasaría en falso si el worker hubiera cargado igual.
    assert(blocked > 0, 'el pedido del worker no pasó por el bloqueo: el caso no probó nada');
  },
  SIN_SERVICE_WORKER,
);

await check('app · arranca con localStorage bloqueado', async (page) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Access is denied for this document.', 'SecurityError');
      },
    });
  });
  await page.goto(site.url(), { waitUntil: 'load', timeout: 60_000 });
  await page.waitForSelector('main h1', { timeout: 10_000 });
  assert(errors.length === 0, `excepciones al arrancar: ${errors.join(' | ')}`);
});

await browser.close();
site.close();

const EXPECTED_CHECKS = 11;
if (results.length < EXPECTED_CHECKS) {
  console.error(`\n✗ e2e-demos: corrieron ${results.length} casos, esperaba ${EXPECTED_CHECKS}.`);
  process.exit(1);
}
const failed = results.filter((r) => !r.ok);
if (failed.length > 0) {
  console.error(`\n✗ e2e-demos: ${failed.length} de ${results.length} casos fallaron.`);
  process.exit(1);
}
console.log(`\n✓ e2e-demos: ${results.length} casos verdes en navegador real.`);
