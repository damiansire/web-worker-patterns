// E2E de comportamiento: ejercita las demos en un navegador real, sobre el build de
// producción servido como en Pages. Cubre lo que un test unitario con workers falsos
// no puede ver: qué llega a PINTARSE, qué mide un worker de verdad y qué pasa cuando
// el script de un worker no carga.
//
// Cada caso nació de un bug real que los tests unitarios dejaban pasar:
//   04  el estado "CONGELADO" nunca se pintaba (cambio de estado y freeze en la misma tarea)
//   04  corriendo el worker y después main, el resultado de main no se veía nunca
//   --  la lección siguiente se abría con el scroll de la anterior
//   01  salir a mitad de corrida dejaba el botón deshabilitado para siempre
//   07  "transferir" medía el arranque del worker, no el envío del buffer
//   13  con el worker caído no había fallback: la demo quedaba sin resultado
//   --  con localStorage bloqueado la app no arrancaba
//
// Uso: node scripts/test/e2e-demos.mjs [distDir]

import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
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
  await page.waitForSelector('article h1, main h1', { timeout: 10_000 });
}

/** Opens the ending as whoever has the twelve stars. */
async function openFinale(page) {
  await page.addInitScript(() => {
    const paths = {
      'conoce-a-main': ['seen'],
      prologo: ['main', 'worker'],
      '01-setinterval-counter': ['main', 'worker'],
      '02-main-thread': ['block'],
      '16-compositor-vs-main': ['main', 'worker'],
    };
    const challenges = Object.keys(paths).slice(1);
    localStorage.setItem('wwp-story', JSON.stringify({ version: 1, paths, challenges }));
  });
  await openExample(page, 'final');
}

/** The longest time the page was blocked since this was called, in ms. */
async function watchFreezes(page) {
  await page.evaluate(() => {
    window.__freezes = [0];
    new PerformanceObserver((list) => {
      window.__freezes.push(...list.getEntries().map((entry) => entry.duration));
    }).observe({ entryTypes: ['longtask'] });
  });
  return () => page.evaluate(() => Math.round(Math.max(...window.__freezes)));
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

await check('04 · el estado CONGELADO se pinta antes de que el main se bloquee', async (page) => {
  await openExample(page, '04-offloading-computation');
  await page.evaluate(() => {
    const probe = { frozenSeenAt: null, renderedAt: null, longTasks: [] };
    window.__probe = probe;
    new MutationObserver(() => {
      const status = document.querySelector('.e-pat-st');
      if (probe.frozenSeenAt !== null || !status?.textContent.includes('CONGELADO')) {
        return;
      }
      probe.frozenSeenAt = performance.now();
      // Un ResizeObserver recién enganchado avisa en el próximo "update the rendering",
      // después de los rAF y del layout y justo antes del pintado. Sirve de testigo de
      // que el navegador llegó a renderizar con el estado nuevo. Un rAF no sirve: si el
      // cambio de estado ocurre dentro de la fase de rAF, el rAF testigo cae en el
      // frame siguiente aunque este frame sí se pinte.
      new ResizeObserver(() => {
        probe.renderedAt ??= performance.now();
      }).observe(status);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        probe.longTasks.push({ start: entry.startTime, duration: entry.duration });
      }
    }).observe({ entryTypes: ['longtask'] });
  });

  await page.fill('#e-n', '3000000');
  await page.getByRole('button', { name: 'Que lo haga main' }).click();
  await page.waitForFunction(() => window.__probe.longTasks.some((t) => t.duration > 150), {
    timeout: 30_000,
  });

  const probe = await page.evaluate(() => window.__probe);
  const freeze = probe.longTasks.reduce((a, b) => (b.duration > a.duration ? b : a));
  assert(probe.frozenSeenAt !== null, 'el texto CONGELADO nunca apareció en el DOM');
  assert(
    probe.frozenSeenAt < freeze.start,
    `CONGELADO entró al DOM en ${probe.frozenSeenAt.toFixed(0)}ms, DESPUÉS de que arrancó ` +
      `el freeze (${freeze.start.toFixed(0)}ms): nunca se vio`,
  );
  assert(
    probe.renderedAt !== null && probe.renderedAt <= freeze.start,
    'el navegador no llegó a renderizar entre el cambio de estado y el freeze',
  );
  return `freeze de ${freeze.duration.toFixed(0)}ms, renderizado ${(freeze.start - probe.renderedAt).toFixed(0)}ms antes`;
});

await check('04 · el resultado del worker y el de main quedan los dos a la vista', async (page) => {
  await openExample(page, '04-offloading-computation');
  await page.fill('#e-n', '200000');
  await page.getByRole('button', { name: 'Que lo haga un worker' }).click();
  await page.waitForSelector('text=Con el worker:', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Que lo haga main' }).click();
  await page.waitForSelector('text=Con main:', { timeout: 30_000 });
  assert(await page.getByText('Con el worker:').isVisible(), 'se perdió el resultado del worker');
});

await check('app · la lección siguiente se abre desde arriba', async (page) => {
  await openExample(page, '03-basic-communication');
  const next = page.getByRole('link', { name: /^(Siguiente|Seguir):/ });
  await next.scrollIntoViewIfNeeded();
  const scrolled = () => page.evaluate(() => document.querySelector('.sh-main').scrollTop);
  assert((await scrolled()) > 0, 'precondición: la lección tendría que tener scroll');
  await next.click();
  await page.waitForURL(/04-offloading-computation/);
  await page.waitForTimeout(500);
  assert((await scrolled()) === 0, 'la lección nueva quedó con el scroll de la anterior');
});

await check('portada · la página se traba de verdad, y sólo si tirás de la soga', async (page) => {
  await page.goto(site.url(), { waitUntil: 'load', timeout: 60_000 });
  await page.waitForTimeout(1_500);
  await page.waitForSelector('.hm-rope', { timeout: 10_000 });
  const longest = await watchFreezes(page);
  await page.waitForTimeout(3_000);
  const alone = await longest();
  assert(alone < 300, `sin tocar nada, la portada se trabó ${alone}ms`);

  await page.locator('.hm-rope').click();
  await page.waitForFunction(() => window.__freezes.some((ms) => ms > 900), { timeout: 20_000 });
  const pulled = await longest();
  assert(pulled < 2_500, `la traba duró ${pulled}ms: más de lo que se puede esperar`);
  await page.locator('.hm-play').click();
  await page.waitForURL(/conoce-a-main/, { timeout: 10_000 });
  return `traba de ${pulled}ms`;
});

await check(
  'intro · la charla sigue sola y espera una sola vez, con main ocupado',
  async (page) => {
    await openExample(page, 'conoce-a-main');
    const step = (id) => page.waitForSelector(`.in[data-step="${id}"]`, { timeout: 40_000 });
    const answer = (name) => page.getByRole('button', { name }).click({ timeout: 40_000 });
    const heart = page.locator('.heart');
    await step('hello');
    await step('code'); // without answering anything
    await answer('Tomá, leé este código');
    await step('tray');
    await heart.click();
    await answer('Ahí van cinco juntas');
    await step('busy');
    const likes = await heart.innerText();
    await answer('Tomá esta caja');
    await page.waitForSelector('text=Main está ocupado', { timeout: 20_000 });

    await page.waitForTimeout(6_000);
    await heart.click();
    await page.waitForSelector('text=Tu toque espera en la bandeja', { timeout: 5_000 });
    assert((await heart.innerText()) === likes, 'la página cambió con main ocupado');
    await page.waitForSelector('.pp-iced', { state: 'detached', timeout: 20_000 });
    await page.waitForFunction(
      (before) => document.querySelector('.heart')?.innerText !== before,
      likes,
      { timeout: 20_000 },
    );
    await step('recap');
    await page.getByRole('link', { name: /^Seguir:/ }).waitFor({ timeout: 40_000 });
  },
);

await check('final · «Una cosa más» traba la página copiando, y pregunta por qué', async (page) => {
  await openFinale(page);
  const longest = await watchFreezes(page);
  await page.getByRole('button', { name: 'Una cosa más…' }).click();
  await page.getByRole('link', { name: 'Averiguar' }).click({ timeout: 40_000 });
  const copy = await longest();
  assert(copy > 100 && copy < 2_500, `copiar trabó ${copy}ms: o no se nota, o es demasiado`);
  await page.waitForURL(/07-transferable-objects/, { timeout: 10_000 });
  return `copiar trabó ${copy}ms`;
});

await check('final · el worker que te llevás anda al abrirlo con doble clic', async (page) => {
  await openFinale(page);
  const file = path.join(tmpdir(), `mi-primer-worker-${process.pid}.html`);
  try {
    const download = page.waitForEvent('download', { timeout: 20_000 });
    await page.getByRole('link', { name: /^Por hoy, listo/ }).click();
    await (await download).saveAs(file);
    await page.goto(pathToFileURL(file).href);
    await page.getByRole('button', { name: 'Que cuente el worker' }).click();
    await page.waitForSelector('text=El worker contó 216816 primos', { timeout: 30_000 });
  } finally {
    await rm(file, { force: true });
  }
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

await check('07 · transferir mide menos que clonar (ida y vuelta real)', async (page) => {
  await openExample(page, '07-transferable-objects');
  const readMs = async (heading) => {
    const title = page.getByRole('heading', { name: heading, exact: true });
    const column = page.locator('section.e-col', { has: title });
    const text = await column.locator('p.e-foot', { hasText: 'ida y vuelta' }).first().innerText();
    // The page writes numbers in Spanish: "1.234" is a thousand and "0,7" is less than one.
    const shown = text.match(/ida y vuelta: ([\d.,]+) ms/)?.[1];
    return Number(shown?.replaceAll('.', '').replace(',', '.'));
  };

  // Transferir PRIMERO y en frío: es el caso que antes salía igual o peor que clonar,
  // porque el número incluía bajar y arrancar el worker.
  await page.getByRole('button', { name: 'Transferir los datos' }).click();
  await page.waitForSelector('text=Ahora son del worker', { timeout: 30_000 });
  const transferMs = await readMs('Transferir');

  await page.getByRole('button', { name: 'Copiar los datos' }).click();
  await page.waitForSelector('text=Main conserva los suyos', { timeout: 30_000 });
  const cloneMs = await readMs('Copiar');

  assert(Number.isFinite(transferMs) && Number.isFinite(cloneMs), 'no pude leer los ms');
  assert(
    transferMs < cloneMs,
    `transferir (${transferMs}ms) no fue más rápido que clonar (${cloneMs}ms)`,
  );
  return `transferir ${transferMs}ms · clonar ${cloneMs}ms (64 MB)`;
});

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
    await page.getByRole('button', { name: 'Procesar' }).click();
    await page.waitForSelector('text=Plan B, corrió en main', { timeout: 30_000 });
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

const EXPECTED_CHECKS = 12;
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
