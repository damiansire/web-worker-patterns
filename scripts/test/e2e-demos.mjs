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
//   --  el hielo de los niveles aparecía recién cuando main ya estaba libre
//   07  "transferir" medía el arranque del worker, no el envío del buffer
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
  const next = page.getByRole('link', { name: /^Siguiente:/ });
  await next.scrollIntoViewIfNeeded();
  const scrolled = () => page.evaluate(() => document.querySelector('.sh-main').scrollTop);
  assert((await scrolled()) > 0, 'precondición: la lección tendría que tener scroll');
  await next.click();
  await page.waitForURL(/08-shared-worker/);
  await page.waitForTimeout(500);
  assert((await scrolled()) === 0, 'la lección nueva quedó con el scroll de la anterior');
});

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

/**
 * Whoever plays a level with a scene: presses its buttons and writes down all that is said. The
 * talk goes on by itself; this only saves the time it takes to read it.
 */
async function playerOf(page) {
  await page.evaluate(() => {
    const talk = document.querySelector('.lv-talk [aria-live]');
    window.__said = [talk.textContent];
    new MutationObserver(() => window.__said.push(talk.textContent)).observe(talk, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const until = async (what, happened) => {
    const end = Date.now() + 60_000;
    for (;;) {
      const found = await happened();
      if (found) return found;
      assert(Date.now() < end, `nunca llegó: ${what}`);
      const read = button('Ya lo leí, seguir');
      if (await read.isVisible()) await read.click({ timeout: 500 }).catch(() => undefined);
      await page.waitForTimeout(60);
    }
  };
  return {
    says: (text) =>
      until(text, async () =>
        (await page.evaluate(() => window.__said)).find((l) => l.includes(text)),
      ),
    press: async (name) => {
      await until(name, () => button(name).isVisible());
      await button(name).click();
    },
  };
}

await check(
  'niveles · el hielo se ve antes de la traba, y main cuenta tus toques',
  async (page) => {
    await openExample(page, 'prologo');
    const level = await playerOf(page);
    await page.evaluate(() => {
      const probe = { icedAt: null, renderedAt: null, longTasks: [] };
      window.__probe = probe;
      new MutationObserver(() => {
        const ice = document.querySelector('.pp-iced');
        if (!ice || probe.icedAt !== null) return;
        probe.icedAt = performance.now();
        // Like in 04: it tells when the browser got to draw with the ice on.
        new ResizeObserver(() => (probe.renderedAt ??= performance.now())).observe(ice);
      }).observe(document.body, { subtree: true, attributeFilter: ['class'] });
      new PerformanceObserver((list) => {
        for (const { startTime, duration } of list.getEntries()) {
          probe.longTasks.push({ start: startTime, duration });
        }
      }).observe({ entryTypes: ['longtask'] });
    });

    // Asked now: with main busy, the page wouldn't answer where he is.
    const box = await page.locator('.jh-main-pose').boundingBox();
    const main = { x: box.x + box.width / 2, y: box.y + box.height * 0.6 };
    await level.press('Soltar la caja');
    const cdp = await page.context().newCDPSession(page);
    for (let i = 0; i < 14; i++) {
      for (const type of ['mousePressed', 'mouseReleased']) {
        // Not awaited: with the page blocked, the answer comes when main is back.
        void cdp.send('Input.dispatchMouseEvent', { type, ...main, button: 'left', clickCount: 1 });
      }
      await page.waitForTimeout(300);
    }

    const told = await level.says('Volví.');
    await page.waitForFunction(() => window.__probe.longTasks.some((t) => t.duration > 1500));
    const probe = await page.evaluate(() => window.__probe);
    const freeze = probe.longTasks.reduce((a, b) => (b.duration > a.duration ? b : a));
    assert(
      probe.renderedAt !== null && probe.renderedAt <= freeze.start,
      'la página se trabó antes de que se viera el hielo',
    );
    assert(freeze.duration < 3000, `la traba duró ${freeze.duration.toFixed(0)}ms`);
    // One every 300 ms: what he says has to be what was made in that time, give or take one.
    const counted = Number(told.match(/Me tocaste (\d+) veces/)?.[1]);
    const made = freeze.duration / 300;
    assert(Math.abs(counted - made) < 2, `hice ${made.toFixed(1)} toques y main dijo «${told}»`);

    // The way out: the same box for a worker, and then another one that you give.
    await level.press('Golpear la puerta');
    await level.says('Tardé');
    await level.press('Un worker');
    const goOn = page.getByRole('link', { name: /^Seguir:/ });
    await goOn.first().waitFor({ timeout: 30_000 });
    const stars = page.getByRole('button', { name: /^Tenés 3 de 3 estrellas/ });
    assert(await stars.isVisible(), 'faltan estrellas al final');
    return `traba de ${freeze.duration.toFixed(0)}ms · ${told}`;
  },
);

await check('01 · con main ocupado, los tics del worker no paran', async (page) => {
  await openExample(page, '01-setinterval-counter');
  const level = await playerOf(page);
  await level.press('Soltar la caja');
  await level.says('Las mías las prendí yo'); // he painted them: the canvas is his
  // The longest time between two ticks of each one, on the bars (in percent, same scale).
  const [main, worker] = await page.evaluate(() =>
    ['main', 'worker'].map((lane) => {
      const ticks = [...document.querySelectorAll(`[data-lane="${lane}"] .tick`)];
      const at = ticks.map((tick) => parseFloat(tick.style.left));
      return { ticks: at.length, gap: Math.max(...at.slice(1).map((x, i) => x - at[i])) };
    }),
  );
  assert(
    main.ticks === 8 && worker.ticks === 8,
    `${main.ticks} y ${worker.ticks} tics, y no 8 y 8`,
  );
  assert(main.gap > worker.gap * 2.5, 'el reloj de main no se frenó, o el del worker también');
});

await check('01 · salir a mitad de la jugada no deja nada corriendo', async (page) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openExample(page, '01-setinterval-counter');
  await (await playerOf(page)).press('Soltar la caja');
  await page.waitForTimeout(700); // los relojes ya andan y la caja está por caer

  // Se sale por el logo de la barra de arriba, que lleva a la portada.
  await page.getByRole('link', { name: 'Web Worker Patterns', exact: true }).click();
  await page.waitForURL((url) => !url.pathname.includes('/example/'));
  // Con el nivel cerrado, la caja no le cae a nadie: la portada no se traba.
  const longest = await page.evaluate(
    () =>
      new Promise((done) => {
        let last = performance.now();
        let gap = 0;
        const timer = setInterval(() => {
          gap = Math.max(gap, performance.now() - last);
          last = performance.now();
        }, 50);
        setTimeout(() => (clearInterval(timer), done(gap)), 3500);
      }),
  );
  assert(longest < 1000, `la portada se trabó ${longest.toFixed(0)}ms`);

  await page.goBack();
  await page.waitForSelector('article h1');
  await (await playerOf(page)).press('Soltar la caja'); // arranca de nuevo, entero
  assert(errors.length === 0, `excepciones: ${errors.join(' | ')}`);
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

const EXPECTED_CHECKS = 10;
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
