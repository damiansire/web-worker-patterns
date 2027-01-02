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
//   --  un doble clic en «Empezar de cero» caía en «Sí, borrar» y se perdía todo lo jugado
//   --  en un teléfono chico, o acostado, «Seguir» quedaba abajo de todo
//   --  para adelantar la charla solo servía una flechita que casi no se veía, y no el globo entero
//   --  si tardabas, los botones se apretaban solos y el juego hacía tu parte
//   01  salir a mitad de corrida dejaba el botón deshabilitado para siempre
//   02  con la caja en pedazos, que el navegador llegue de verdad a atender entre uno y otro
//   --  el hielo de los niveles aparecía recién cuando main ya estaba libre
//   --  el worker al que main le prestaba el canvas justo antes de trabarse no pintaba nada hasta
//       que main volvía; y al jugar otra vez, el canvas ya prestado dejaba el nivel muerto
//   --  con la lista abierta encima, o leyendo el código en un teléfono, el nivel seguía sin vos
//   --  la ayuda de los niveles tapaba lo que explicaba; en un teléfono, un cartel que cae fuera de
//       la pantalla o debajo de otra cosa no se puede tocar
//   16  el aro lo mueve el compositor, pero sólo si llegó a pintarse antes de la traba
//   --  en un teléfono bajo, "tu página" tapaba los botones de tres niveles y se quedaba con el toque
//   --  al ganar se abría solo el código: la escena se achicaba y «Seguir» se corría de abajo del dedo
//   --  la pausa no callaba la música; y con main trabado tiene que oírse el tambor y nada más
//   --  «Un minuto» y «Seis cajas» no se podían jugar enteras con el teclado: el foco se iba con cada
//       tarjeta, y con la caja que se cortaba
//   --  con la conexión lenta, la primera visita pasaba segundos en blanco
//   --  la portada: en una tableta parada no encontraba su tamaño y parpadeaba sin parar, y en una
//       ventana baja se le cortaba el título
//   07  "transferir" medía el arranque del worker, no el envío del buffer
//   08  la otra pestaña era un dibujo: ahora es una de verdad, con el mismo worker
//   12  un solo worker sumaba y nadie pisaba a nadie: ahora son dos sobre la misma memoria
//   13  con el worker caído no había fallback: la demo quedaba sin resultado
//   --  con localStorage bloqueado la app no arrancaba
//   --  en la primera visita la página podía recargarse antes de tiempo, y quedaba sin la memoria
//       compartida que usa el 12
//
// Uso: node scripts/test/e2e-demos.mjs [distDir]

import { readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { readExampleIds, serveDist } from './serve-dist.mjs';
import { paintWallWithTurns } from './shared-wall.mjs';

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

/** Whoever has the twelve stars, or two in each level: then only its last question is left. */
async function withAllStars(page, { butTheLast = false } = {}) {
  await page.addInitScript((butTheLast) => {
    const paths = {
      'conoce-a-main': ['seen'],
      prologo: ['main', 'worker'],
      '01-setinterval-counter': ['main', 'worker'],
      '02-main-thread': ['block'],
      '16-compositor-vs-main': ['main', 'worker'],
    };
    const challenges = butTheLast ? [] : Object.keys(paths).slice(1);
    localStorage.setItem('wwp-story', JSON.stringify({ version: 1, paths, challenges }));
  }, butTheLast);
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

await check('03 · cada viñeta del código encuentra su línea en el archivo', async (page) => {
  await openExample(page, '03-basic-communication');
  await page.getByRole('button', { name: 'El código' }).click();
  const answer = page.locator('default-lesson-comic li').nth(3);
  await answer.getByRole('button').click();
  const marked = page.locator('.is-marked:focus');
  await marked.waitFor({ timeout: 5_000 });
  const line = (await marked.innerText()).trim();
  assert(line.startsWith('worker.onmessage'), `marcó «${line}»`);
  // In Angular the lines are others: there is no comic there.
  await page.getByRole('button', { name: 'Angular' }).click();
  await answer.waitFor({ state: 'detached', timeout: 5_000 });
});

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

  await page.getByRole('button', { name: 'Que la arregle main' }).click();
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
  await page.getByRole('button', { name: 'Que la arregle el worker' }).click();
  await time(worker).waitFor({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Que la arregle main' }).click();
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

/** The smallest ones that are still around, and a common one lying. */
const PHONES = [
  { width: 360, height: 640 },
  { width: 640, height: 360 },
  { width: 844, height: 390 },
];
/** Laptops, with what the browser leaves of their screen. There the whole page fits, words and all. */
const LAPTOPS = [
  { width: 1663, height: 875 },
  { width: 1366, height: 650 },
  { width: 1280, height: 600 },
  { width: 1080, height: 720 },
];

await check(
  'lecciones · en un teléfono o en una laptop con la ventana baja, entran enteras sin bajar',
  async (page) => {
    const windows = [...PHONES, ...LAPTOPS];
    const tight = [];
    let lessons = 0;
    for (const id of readExampleIds('e2e-demos')) {
      await openExample(page, id);
      // The levels of the story are not lessons: they have their own way of fitting.
      if ((await page.locator('.e-demo').count()) === 0) continue;
      await page.waitForSelector('.e-mission', { timeout: 10_000 });
      lessons += 1;
      for (const size of windows) {
        await page.setViewportSize(size);
        await page.waitForTimeout(150);
        const over = await page.evaluate((whole) => {
          const card = document.querySelector('.e-demo').getBoundingClientRect();
          const main = document.querySelector('.sh-main');
          return Math.round(
            Math.max(
              card.bottom - innerHeight,
              card.right - innerWidth,
              whole ? main.scrollHeight - main.clientHeight : 0,
            ),
          );
        }, LAPTOPS.includes(size));
        if (over > 0) tight.push(`${id} se pasa ${over}px en ${size.width}x${size.height}`);
      }
    }
    assert(lessons >= 13, `medí ${lessons} lecciones, y son 13`);
    assert(tight.length === 0, tight.join(' · '));
    return `${lessons} lecciones en ${windows.length} tamaños`;
  },
  { viewport: PHONES[0] },
);

await check(
  'app · mientras baja, se ve el nombre del juego; cuando hay una pantalla, se va',
  async (page) => {
    // Every piece of the game takes a while: first the frame, then the home, then what it needs.
    await page.route(/\/chunk-[^/]+\.js$/, async (route) => {
      await new Promise((later) => setTimeout(later, 500));
      await route.continue();
    });
    await page.goto(site.url(), { waitUntil: 'load', timeout: 60_000 });
    const name = page.locator('.boot');
    let looks = 0;
    while (!(await page.locator('main h1').count())) {
      assert(looks < 200, 'la portada no llegó nunca');
      // One look for both: between two, the home could arrive.
      const blank = await page.evaluate(
        () => !document.querySelector('main h1') && !document.querySelector('.boot'),
      );
      assert(!blank, 'la pantalla quedó en blanco antes de la portada');
      looks += 1;
      await page.waitForTimeout(50);
    }
    assert(looks > 5, 'la portada llegó enseguida: el caso no probó nada');
    await name.waitFor({ state: 'detached', timeout: 2_000 });
  },
  SIN_SERVICE_WORKER,
);

await check(
  'app · si una pantalla no llega, la de antes sigue ahí, y se puede probar otra vez',
  async (page) => {
    let offline = false;
    await page.route(/\/chunk-[^/]+\.js$/, (route) => (offline ? route.abort() : route.continue()));
    await page.goto(site.url(), { waitUntil: 'load', timeout: 60_000 });
    const home = page.getByRole('heading', { name: 'La historia de main' });
    await home.waitFor({ timeout: 10_000 });
    await page.waitForTimeout(1_000); // what the home brings ahead isn't a lesson
    offline = true;
    const open = async () => {
      await page.getByRole('button', { name: 'Niveles y lecciones' }).click();
      await page.locator('#sh-side a', { hasText: 'Pasale lo pesado' }).click();
    };
    await open();
    await page.waitForTimeout(1_500);
    assert(await home.count(), 'sin la pantalla nueva, la de antes ya no estaba');
    offline = false;
    if (await page.locator('.is-side-open').count()) await page.keyboard.press('Escape');
    await open();
    await page.getByRole('button', { name: 'Que la arregle main' }).waitFor({ timeout: 10_000 });
  },
  SIN_SERVICE_WORKER,
);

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
  await page.waitForURL(/un-minuto/, { timeout: 10_000 });
  return `traba de ${pulled}ms`;
});

/** Upright tablets and low windows: there the page of the home had no size that fitted. */
const TIGHT_HOMES = [
  [820, 1180],
  [744, 1133],
  [800, 1280],
  [1280, 577],
  [1366, 625],
  [1024, 768],
  [800, 600],
  [768, 560],
  [844, 390],
];

await check('portada · entra entera y se queda quieta, diga lo que diga el botón', async (page) => {
  await page.addInitScript(() => {
    const save = { version: 1, paths: { 'conoce-a-main': ['seen'] }, challenges: [] };
    localStorage.setItem('wwp-story', JSON.stringify(save));
  });
  await page.goto(site.url(), { waitUntil: 'load', timeout: 60_000 });
  await page.waitForSelector('.hm-card.is-back', { timeout: 10_000 });
  const wrong = [];
  for (const [width, height] of TIGHT_HOMES) {
    await page.setViewportSize({ width, height });
    for (const label of [
      'Seguir: Main y su malabar',
      'Te falta una estrella: Lo que no se congela',
    ]) {
      const { cut, sizes } = await page.evaluate(async (words) => {
        const frame = () => new Promise(requestAnimationFrame);
        const card = document.querySelector('.hm-page');
        card.querySelector('.hm-play span').textContent = words;
        for (let i = 0; i < 4; i++) await frame(); // it takes its size
        const heights = new Set();
        for (let i = 0; i < 10; i++) {
          await frame();
          heights.add(card.offsetHeight);
        }
        const stage = card.closest('.hm-stage').getBoundingClientRect();
        const { top } = card.getBoundingClientRect();
        return { cut: Math.round(stage.top - top), sizes: heights.size };
      }, label);
      const where = `con «${label}» en ${width}x${height}`;
      if (cut > 0) wrong.push(`se corta ${cut}px ${where}`);
      if (sizes > 1) wrong.push(`no se queda quieta ${where}`);
    }
  }
  assert(wrong.length === 0, wrong.join(' · '));
  return `${TIGHT_HOMES.length} ventanas`;
});

/** Plays "Un minuto": does the card in the hands, again and again, until something happens. */
async function doCardsUntil(page, what, happened) {
  const card = page.locator('.min-card').first();
  const end = Date.now() + 90_000;
  while (!(await happened())) {
    assert(Date.now() < end, `nunca llegó: ${what}`);
    // The one that was just done is on its way to the page: the next turn finds the next one.
    if (await card.count()) await card.click({ force: true, timeout: 500 }).catch(() => undefined);
    await page.waitForTimeout(100);
  }
}

await check(
  'un minuto · con la foto en las manos la página espera, y la traba de main es de verdad',
  async (page) => {
    await openExample(page, 'un-minuto');
    const heart = page.locator('.min-heart');
    const likes = () => heart.locator('b').innerText();
    await page.locator('.min-card').first().waitFor({ timeout: 20_000 });
    assert((await likes()) === '0', 'la página cambió antes de que hicieras la tarjeta');
    await doCardsUntil(page, 'el corazón', async () => (await likes()) !== '0');

    // What is touched with the photo in the hands goes to the end of the row.
    await doCardsUntil(page, 'la foto', () => page.locator('.min-page.pp-iced').isVisible());
    const before = await likes();
    await heart.click();
    await page.waitForTimeout(600);
    assert((await likes()) === before, 'la página contestó con la foto en las manos');

    const box = page.getByRole('button', { name: 'Soltarle la caja a main' });
    await doCardsUntil(page, 'main', () => box.isVisible());
    // Asked now: with main busy, the page wouldn't answer where it is.
    const { x, y } = await heart.boundingBox();
    const longest = await watchFreezes(page);
    await box.click();
    const cdp = await page.context().newCDPSession(page);
    for (let i = 0; i < 10; i++) {
      for (const type of ['mousePressed', 'mouseReleased']) {
        const at = { x: x + 20, y: y + 20, button: 'left', clickCount: 1 };
        void cdp.send('Input.dispatchMouseEvent', { type, ...at });
      }
      await page.waitForTimeout(300);
    }
    const says = page.locator('.min-says', { hasText: 'Estuve' });
    const told = (await says.innerText({ timeout: 20_000 })).trim();
    const ms = await longest();
    assert(ms > 1_500 && ms < 3_000, `la traba duró ${ms}ms`);
    assert(/Tocaste \d+ veces/.test(told), `con la página trabada la toqué, y main dijo «${told}»`);
    await page.getByRole('link', { name: /^Seguir:/ }).waitFor({ timeout: 30_000 });

    // What is typed gets to the field as it is, spaces and all.
    await page.locator('.min-field').click();
    await page.keyboard.type('eh, probando');
    await page.locator('.min-typed', { hasText: 'eh, probando' }).waitFor({ timeout: 5_000 });
    // The violet hand is still there in another window. It was left out of it, and of the next round.
    await page.waitForTimeout(1_000);
    await page.setViewportSize({ width: 1100, height: 640 });
    await page.waitForTimeout(300);
    const [stage, yarn] = await Promise.all(
      ['.min-stage', '.min-yarn--worker .min-ball'].map((s) => page.locator(s).boundingBox()),
    );
    assert(yarn.x + yarn.width < stage.x + stage.width, 'la mano violeta quedó afuera');
    return `traba de ${ms}ms · ${told}`;
  },
);

await check(
  'portada · la puerta chica lleva derecho a «Seis cajas», y main lo toma en serio',
  async (page) => {
    await page.goto(site.url(), { waitUntil: 'load', timeout: 60_000 });
    await page.waitForTimeout(1_500);
    await page.getByRole('link', { name: 'Ya sé qué es un worker' }).click({ timeout: 10_000 });
    await page.waitForURL(/seis-cajas/, { timeout: 10_000 });
    await page.locator('.six-says', { hasText: 'A ver si es cierto' }).waitFor({ timeout: 10_000 });
    await page.locator('.six[data-phase="choose"]').waitFor({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Mandársela al worker' }).click();
    await page.locator('.six-says', { hasText: 'La hace él' }).waitFor({ timeout: 20_000 });
  },
);

await check(
  'intro · la charla sigue sola, y cuando te toca te espera sin contestar por vos',
  async (page) => {
    await openExample(page, 'conoce-a-main');
    const step = (id) => page.waitForSelector(`.in[data-step="${id}"]`, { timeout: 40_000 });
    const answer = (name) => page.getByRole('button', { name }).click({ timeout: 40_000 });
    const heart = page.locator('.heart');
    await step('hello');
    const line = () => page.locator('.lv-talk [aria-live]').textContent();
    const greets = await line();
    // The buttons used to press themselves from the 7 s on; this one, at 10.
    await page.waitForTimeout(12_000);
    assert((await line()) === greets, `siguió sin vos: «${await line()}»`);
    await answer('¡Hola, main!');
    await answer('Tomá, leé este código');
    await step('tray');
    await heart.click();
    await answer('Ahí van cinco juntas');
    await step('busy');
    const likes = await heart.innerText();
    await answer('Tomá esta caja');
    await page.waitForSelector('text=Main está ocupado', { timeout: 20_000 });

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

await check(
  'intro · con el teclado, cada turno espera con el foco en lo que hay que hacer',
  async (page) => {
    await openExample(page, 'conoce-a-main');
    const hello = page.getByRole('button', { name: '¡Hola, main!' });
    await hello.waitFor({ timeout: 40_000 });
    for (let i = 0; i < 40; i++) {
      if (await hello.evaluate((el) => el === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    // One Enter in each turn, and nothing else, until the way on has the focus.
    const turns = [];
    const onIt = (thing) => page.waitForSelector(`${thing}:focus`, { timeout: 60_000 });
    for (const thing of ['.lv-act', '.lv-act', '.heart', '.lv-act', '.lv-act', '.heart']) {
      const focused = await onIt(thing);
      turns.push((await focused.innerText()).trim());
      await page.keyboard.press('Enter');
      await page.waitForTimeout(300);
    }
    const last = await onIt('a.lv-act');
    assert((await last.innerText()).startsWith('Seguir'), 'el foco no llegó a «Seguir»');
    return turns.join(' · ');
  },
);

await check('niveles · lo que muestra la mano, hecho ahí mismo, es la respuesta', async (page) => {
  /** Does what the hand does, where it does it. */
  const imitate = async (gesture) => {
    const hand = page.locator(`default-story-hand[data-gesture="${gesture}"]`);
    await hand.waitFor({ state: 'attached', timeout: 40_000 });
    await page.waitForTimeout(1_600); // it comes in a moment later
    const [x, y, dx, dy] = await hand.evaluate((el) => {
      const { x, y } = el.getBoundingClientRect(); // the tip of its finger
      const css = getComputedStyle(el);
      const [unit, ...far] = ['--u', '--dx', '--dy'].map((name) =>
        parseFloat(css.getPropertyValue(name) || '0'),
      );
      return [x, y, ...far.map((units) => units * unit)];
    });
    await page.mouse.move(x, y);
    if (gesture === 'drag') {
      await page.mouse.down();
      await page.mouse.move(x + dx, y + dy, { steps: 6 });
      await page.mouse.up();
    } else for (let i = 0; i < (gesture === 'taps' ? 6 : 1); i++) await page.mouse.click(x, y);
    await hand.waitFor({ state: 'detached', timeout: 5_000 });
  };
  await openExample(page, 'conoce-a-main');
  for (const gesture of ['tap', 'drag', 'tap', 'taps', 'tap', 'tap']) await imitate(gesture);
  await openExample(page, 'prologo');
  for (const gesture of ['tap', 'knock']) await imitate(gesture);
  await page.waitForSelector('text=Soy otro hilo', { timeout: 10_000 });
});

/** Who should do each box of "Seis cajas", by what a screen reader says of it. */
const WHO_DOES_IT = [
  [/ya la tiene hecha/, 'Tirarla a la basura'],
  [/achicar foto|ordenar lista/, 'Mandársela al worker'],
  [/poner estrellas/, 'Cortarla en pedazos, para que main la haga de a poco'],
  [/sumar|pintar/, 'Dársela a main'],
];

await check(
  'seis cajas · con el teclado, y cada una a quien corresponde, la página no se traba nunca',
  async (page) => {
    await withAllStars(page);
    await openExample(page, 'seis-cajas');
    const screen = page.locator('.six');
    const press = (name) => page.getByRole('button', { name }).press('Enter');
    const end = Date.now() + 120_000;
    for (;;) {
      const phase = await screen.getAttribute('data-phase');
      if (phase === 'over') break;
      assert(Date.now() < end, `la vuelta no terminó: quedó en «${phase}»`);
      if (phase === 'ready') await press('¡Viajar!');
      if (phase === 'choose') {
        const box = page.getByRole('button', { name: /^Caja:/ });
        const label = await box.getAttribute('aria-label');
        await box.press('Enter');
        await press(WHO_DOES_IT.find(([what]) => what.test(label))[1]);
      }
      await page.waitForTimeout(150);
    }
    const board = await page.getByRole('region', { name: 'Cómo te fue' }).innerText();
    assert(/6 de 6/.test(board), `el tablero dice «${board.replace(/\s+/g, ' ')}»`);
    assert(/no se trabó nunca/.test(board), 'bien repartidas, la página se trabó igual');
    const { best } = await page.evaluate(() => JSON.parse(localStorage.getItem('wwp-story')));
    assert(best?.well === 6, 'la mejor vuelta no quedó guardada');
    await page.waitForSelector('text=/Me tocaste|Me trabaste|¡Llegaste al final!/', {
      timeout: 20_000,
    });
    await page.getByRole('link', { name: 'Una cosa más…' }).press('Enter');
    await page.waitForURL(/final/, { timeout: 10_000 });
  },
);

await check('final · «Una cosa más» traba la página copiando, y pregunta por qué', async (page) => {
  await withAllStars(page);
  await openExample(page, 'armalo-vos');
  const longest = await watchFreezes(page);
  await page.getByRole('button', { name: 'Niveles y lecciones' }).click();
  await page.locator('#sh-side a', { hasText: 'Una cosa más…' }).click();
  await page.getByRole('link', { name: 'Averiguar' }).click({ timeout: 40_000 });
  const copy = await longest();
  assert(copy > 100 && copy < 2_500, `copiar trabó ${copy}ms: o no se nota, o es demasiado`);
  await page.waitForURL(/07-transferable-objects/, { timeout: 10_000 });
  return `copiar trabó ${copy}ms`;
});

await check('final · «Armalo vos» se abre desde arriba, y al volver se ve qué tocar', async (page) => {
  await page.setViewportSize({ width: 375, height: 553 });
  await openExample(page, 'final');
  await page.getByRole('button', { name: /^Armalo vos/ }).click({ timeout: 40_000 });
  await page.locator('default-story-build').waitFor({ timeout: 10_000 });
  await page.waitForFunction(
    () => {
      const [stage, screen] = ['.fi', '.sh-main'].map((s) => document.querySelector(s));
      return stage.getBoundingClientRect().top >= screen.getBoundingClientRect().top - 1;
    },
    null,
    { timeout: 5_000 },
  );
  await page.getByRole('button', { name: 'Volver' }).click();
  await page.waitForTimeout(300);
  const way = await page.getByRole('link', { name: 'Averiguar' }).boundingBox();
  assert(way.y + way.height <= 553, `«Averiguar» quedó en ${Math.round(way.y)}, abajo de todo`);
});

await check(
  'final · las cinco tiras arman un worker que tira dados, y los archivos que te llevás andan',
  async (page) => {
    await openExample(page, 'armalo-vos');
    const strip = (does) => page.locator('.bu-strip', { hasText: does });
    // Too soon: main says why, and nothing is lost.
    await strip('Mostrá la respuesta').click();
    await page.waitForSelector('text=Todavía no hay ninguna respuesta.');
    const order = [
      ['Creá el worker', 'Ahí está. Se sentó'],
      ['Mandale un mensaje', 'no sabe qué hacer'],
      ['Cuando llega, tirá dados', 'no nos dijo nada'],
      ['Contestá', 'nadie abrió el mensaje'],
      ['Mostrá la respuesta', '/¡Anda! Sacó \\d+ seises seguidos/'],
    ];
    for (const [does, says] of order) {
      await strip(does).click();
      await page.waitForSelector(`text=${says}`, { timeout: 30_000 });
    }

    const download = page.waitForEvent('download', { timeout: 20_000 });
    await page.getByRole('link', { name: /^Llevármelo/ }).click({ timeout: 20_000 });
    const file = path.join(tmpdir(), `mi-primer-worker-${process.pid}.html`);
    try {
      await (await download).saveAs(file);
      const html = await readFile(file, 'utf8');
      // What it says to copy, taken out of there before going to the file itself.
      const [index, worker] = await page.evaluate((text) => {
        const taken = new DOMParser().parseFromString(text, 'text/html');
        return ['index-html', 'worker-js'].map((id) => taken.getElementById(id).textContent);
      }, html);

      // With a double click: from the disk, and with no server.
      await page.goto(pathToFileURL(file).href);
      await page.getByRole('button', { name: 'Que tire el worker' }).click();
      await page.waitForSelector('text=/El worker sacó \\d+ seises seguidos/', { timeout: 30_000 });

      // Copied as it is into two files, with a server.
      const files = {
        'index.html': ['text/html', index],
        'worker.js': ['text/javascript', worker],
      };
      await page.route('http://mi-worker.test/*', (route) => {
        const [contentType, body] = files[new URL(route.request().url()).pathname.slice(1)];
        return route.fulfill({ contentType, body });
      });
      await page.goto('http://mi-worker.test/index.html');
      await page.waitForSelector('text=/^\\d+ seises seguidos$/', { timeout: 30_000 });
    } finally {
      await rm(file, { force: true });
    }
  },
);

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
    // The third one is in the hard round.
    const stars = page.getByRole('button', { name: /^Tenés 2 de 3 estrellas/ });
    assert(await stars.isVisible(), 'faltan estrellas al final');
    return `traba de ${freeze.duration.toFixed(0)}ms · ${told}`;
  },
);

await check(
  'niveles · otra vez: el worker pinta con main trabado, y cada vuelta trae sus fotos',
  async (page) => {
    await withAllStars(page);
    await openExample(page, 'prologo');
    const level = await playerOf(page);
    const wide = (lane) =>
      page
        .locator(`.lv-bars [data-lane="${lane}"] .job`)
        .evaluate((job) => parseFloat(job.style.width));
    const told = [];
    for (const again of ['Otra vez, con dos fotos', 'Otra vez']) {
      await page.evaluate(() => (window.__said = []));
      await level.press(again);
      await level.press('Una cada uno');
      told.push(await level.says('sin atenderte'));
      // At the same time, and not one after the other: his canvas didn't need main.
      const [main, worker] = [await wide('main'), await wide('worker')];
      assert(worker < main * 1.7, `el worker tardó ${(worker / main).toFixed(1)} veces main`);
      // His photo is on a canvas of the page too: in Firefox, what is on the lent one goes with him.
      const kept = await page.evaluate(() =>
        [...document.querySelectorAll('default-photo canvas:last-of-type')].some(
          (own) => own.getContext('2d').getImageData(0, own.height - 1, 1, 1).data[3] > 0,
        ),
      );
      assert(kept, 'la foto del worker no quedó en la página');
    }
    return told.join(' · ');
  },
);

await check(
  'niveles · la respuesta dice cuánto vale, y la difícil da la estrella que falta',
  async (page) => {
    // Somebody who got the last question of the level right the first time.
    await page.addInitScript(() => {
      const paths = { 'conoce-a-main': ['seen'], prologo: ['worker'] };
      const stars = { prologo: ['solved', 'first'] };
      localStorage.setItem('wwp-story', JSON.stringify({ version: 1, paths, stars }));
    });
    await openExample(page, 'prologo');
    const level = await playerOf(page);
    const stars = (n) =>
      page.getByRole('button', { name: new RegExp(`^Tenés ${n} de 3 estrellas`) });
    const worth = await page.locator('.lv-stakes').innerText({ timeout: 10_000 });
    assert(worth.includes('la difícil'), `la etiqueta de la pregunta dice «${worth}»`);
    await level.press('Una cada uno');
    await level.says('¿Habrá otra forma?');
    assert(await stars(2).isVisible(), 'dio la estrella sin que la ganaran');
    await level.press('Otra vez');
    await level.press('El worker');
    await level.says('¡Las tres!');
    await stars(3).waitFor({ timeout: 10_000 });
    await page.locator('.lv-stakes').waitFor({ state: 'detached', timeout: 5_000 });
  },
);

await check(
  'niveles · un doble toque en «Revancha» no contesta la pregunta que trae',
  async (page) => {
    // Somebody who got the last question right, and not the first time.
    await page.addInitScript(() => {
      const id = '01-setinterval-counter';
      const paths = { 'conoce-a-main': ['seen'], prologo: ['worker'], [id]: ['worker', 'missed'] };
      const stars = { [id]: ['solved'] };
      localStorage.setItem('wwp-story', JSON.stringify({ version: 1, paths, stars }));
    });
    await openExample(page, '01-setinterval-counter');
    const level = await playerOf(page);
    await level.press('El worker'); // it isn't for him: main keeps the star for another one
    const rematch = page.getByRole('button', { name: 'Revancha', exact: true });
    await rematch.waitFor({ timeout: 30_000 });
    await rematch.dblclick({ delay: 40 });
    await page.waitForTimeout(1_200);
    const answers = await page.locator('.lv-actions button').count();
    assert(answers === 2, 'el segundo toque contestó sin que se leyera la pregunta');
    // With the keyboard, Enter goes on with the talk: it doesn't choose for whoever keeps pressing it.
    await level.press('El worker');
    await rematch.waitFor({ timeout: 30_000 });
    await rematch.press('Enter');
    await page.waitForTimeout(600);
    for (let i = 0; i < 3; i++) await page.keyboard.press('Enter', { delay: 60 });
    await page.waitForTimeout(300);
    assert((await page.locator('.lv-actions button').count()) === 2, 'contestó el Enter de más');
  },
);

await check('niveles · al ganar nada cambia de lugar, y el código lo abre quien quiere', async (page) => {
  await withAllStars(page, { butTheLast: true });
  await openExample(page, 'prologo');
  const level = await playerOf(page);
  const room = page.locator('.lv-stage');
  const played = await room.boundingBox();
  // What sticks out of the screen brings a scrollbar, and with it everything moves. Here there are
  // none to be seen, but in a window of Windows they take their room.
  await page.evaluate(() => {
    const screen = document.querySelector('.sh-main');
    window.__out = 0;
    const look = () => {
      const { scrollWidth, clientWidth, scrollHeight, clientHeight } = screen;
      const out = Math.max(scrollWidth - clientWidth, scrollHeight - clientHeight);
      window.__out = Math.max(window.__out, out);
      requestAnimationFrame(look);
    };
    look();
  });
  await level.press('Un worker');
  const goOn = page.getByRole('link', { name: /^Seguir:/ });
  await goOn.waitFor({ timeout: 30_000 });
  const first = await goOn.boundingBox();
  await page.waitForTimeout(2_500); // everybody celebrates meanwhile
  await level.says('Tocá');
  await page.waitForTimeout(2_500); // and the button of the code calls for you
  const out = await page.evaluate(() => window.__out);
  assert(!out, `algo se salió ${out} px de la pantalla: con barras, todo se corre`);
  const [won, last] = [await room.boundingBox(), await goOn.boundingBox()];
  assert(won.width === played.width, `la escena pasó de ${played.width} a ${won.width} px`);
  const moved = Math.round(Math.hypot(last.x - first.x, last.y - first.y));
  assert(moved < 2, `«Seguir» se corrió ${moved} px`);
  const code = page.getByRole('heading', { name: 'Lo que pasó, en código' });
  assert(!(await code.count()), 'el código se abrió solo');
  await page.getByRole('button', { name: 'Ver el código' }).click({ timeout: 2_000 });
  await code.waitFor({ timeout: 2_000 });
});

await check('niveles · tocar el globo adelanta la charla', async (page) => {
  await openExample(page, '01-setinterval-counter');
  await page
    .locator('.lv-actions button', { hasText: 'Soltar la caja' })
    .click({ timeout: 30_000 });
  const line = page.locator('.lv-talk .lv-line');
  // On its own the line stays over 3 s. Far from the arrow, that is in the other corner.
  const touchBubble = () =>
    page.locator('.lv-bubble').click({ position: { x: 12, y: 12 }, timeout: 5_000 });
  await page.locator('.lv-read').waitFor({ timeout: 20_000 });
  const before = await line.innerText();
  await page.waitForTimeout(400); // too soon, it is the second click of a double one
  const start = Date.now();
  await touchBubble();
  await page.waitForFunction(
    (text) => document.querySelector('.lv-talk .lv-line')?.innerText !== text,
    before,
    { timeout: 10_000 },
  );
  const ms = Date.now() - start;
  assert(ms < 2_000, `la frase siguió ${ms} ms después del toque`);
  return `la siguiente llegó a los ${ms} ms`;
});

await check(
  'niveles · una palabra subrayada se explica, y mientras tanto el globo espera',
  async (page) => {
    await openExample(page, 'conoce-a-main');
    // On your turn the talk waits anyway: it has to be a line that goes on by itself.
    await page.getByRole('button', { name: '¡Hola, main!' }).click({ timeout: 20_000 });
    await page.locator('.lv-bubble:has(.lv-read) .lv-word').first().click({ timeout: 20_000 });
    await page.locator('.lv-meaning').waitFor({ timeout: 2_000 });
    assert(
      !(await page.locator('.lv-read').count()),
      'el globo seguía la charla con la explicación encima',
    );
    await page.locator('.lv-meaning button').click();
    await page.locator('.lv-read').waitFor({ timeout: 2_000 });
  },
);

await check(
  'niveles · en pausa se lee lo que decía, y el globo no tapa los botones',
  async (page) => {
    const sizes = [
      [1440, 900],
      [375, 553],
      [640, 360],
    ];
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await openExample(page, 'prologo');
      await page.locator('.lv-line').first().waitFor({ timeout: 20_000 });
      await page.getByRole('button', { name: 'Pausa' }).click();
      await page.locator('.lv-stopped').waitFor({ timeout: 2_000 });
      const [over, covered] = await page.evaluate(() => {
        const [talk, veil] = ['.lv-talk', '.lv-stopped'].map((s) => document.querySelector(s));
        const at = talk.querySelector('.lv-bubble').getBoundingClientRect();
        const covers = ({ left, right, top, bottom }) =>
          left < at.right && right > at.left && top < at.bottom && bottom > at.top;
        return [
          Number(getComputedStyle(talk).zIndex) > Number(getComputedStyle(veil).zIndex),
          [...veil.querySelectorAll('button')].some((b) => covers(b.getBoundingClientRect())),
        ];
      });
      assert(over, `a ${width}x${height}, el velo tapa lo que se quería leer`);
      assert(!covered, `a ${width}x${height}, el globo tapa un botón de la pausa`);
    }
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

await check('02 · con la caja en pedazos, main contesta entre uno y otro', async (page) => {
  await openExample(page, '02-main-thread');
  const level = await playerOf(page);
  // Asked now: with main busy, the page wouldn't answer where it is.
  const { x, y } = await page.getByRole('button', { name: 'Tocame', exact: true }).boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const tap = async (times, everyMs) => {
    for (let i = 0; i < times; i++) {
      for (const type of ['mousePressed', 'mouseReleased']) {
        const at = { x: x + 20, y: y + 20, button: 'left', clickCount: 1 };
        void cdp.send('Input.dispatchMouseEvent', { type, ...at });
      }
      await page.waitForTimeout(everyMs);
    }
  };
  const wholeMs = await watchFreezes(page);
  await level.press('Soltar la caja');
  await tap(14, 300);
  await level.says('me esperaron en la bandeja');
  const whole = await wholeMs();
  assert(whole > 1500, `la caja entera trabó a main solo ${whole}ms`);

  await level.press('En 25 pedazos');
  await level.says('Un pedazo, un vistazo');
  const longestMs = await watchFreezes(page);
  await tap(12, 170);
  await level.says('Ninguno pasó la raya'); // measured by the level, touch by touch
  const longest = await longestMs();
  assert(longest < 200, `el pedazo más largo trabó a main ${longest}ms`);

  // The one that comes closed can't be cut: that is what the worker is for.
  await level.press('Un worker');
  await page
    .getByRole('link', { name: /^Seguir:/ })
    .first()
    .waitFor({ timeout: 30_000 });
  const stars = page.getByRole('button', { name: /^Tenés 2 de 3 estrellas/ });
  assert(await stars.isVisible(), 'faltan estrellas al final');
  return `entera ${whole}ms · el pedazo más largo ${longest || 'menos de 50'}ms`;
});

await check(
  'niveles · los carteles del «?» se pueden tocar todos, y el nivel sigue donde estaba',
  async (page) => {
    await openExample(page, '02-main-thread');
    const level = await playerOf(page);
    await level.says('Soltá la caja');
    // While the box comes down from the ceiling, it has no sign yet.
    await page.waitForFunction(
      () => {
        const edges = (it) => document.querySelector(it)?.getBoundingClientRect();
        return edges('.jh-print')?.top > edges('.lv-bubble').bottom;
      },
      null,
      { timeout: 5_000 },
    );
    await page.getByRole('button', { name: 'Qué es cada cosa', exact: true }).tap();
    const signs = page.locator('default-story-signs').getByRole('button');
    await signs.first().waitFor();
    const bubble = page.locator('.lv-bubble');
    const told = [await bubble.innerText()];
    for (const sign of await signs.all()) {
      await sign.tap({ timeout: 3_000 }); // it doesn't, if there is something over it
      // Main tells about that one, and not something he had already told.
      await page.waitForFunction(
        (before) => !before.includes(document.querySelector('.lv-bubble').innerText),
        told,
        { timeout: 3_000 },
      );
      told.push(await bubble.innerText());
    }
    const count = told.length - 1;
    assert(count >= 4, `había ${count} carteles`);
    await page.getByRole('button', { name: 'Qué es cada cosa', exact: true }).tap();
    await signs.first().waitFor({ state: 'detached', timeout: 3_000 });
    await level.press('Soltar la caja');
    await level.says('Main está ocupado');
    return `${count} carteles`;
  },
  // A phone, once its browser took its share: where they have the least room.
  { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true },
);

await check(
  'niveles · con la lista encima, o el código abajo, el nivel espera y sigue donde estaba',
  async (page) => {
    await openExample(page, 'prologo');
    const level = await playerOf(page);
    const line = () => page.locator('.lv-talk [aria-live]').textContent();
    // Longer than any line takes to be read.
    const waits = async () => {
      const before = await line();
      await page.waitForTimeout(5_000);
      const after = await line();
      assert(after === before, `no esperó: de «${before}» pasó a «${after}»`);
    };
    await level.press('Soltar la caja');
    await level.says('Volví');
    await page.getByRole('button', { name: 'Niveles y lecciones' }).tap();
    await waits();
    await page.keyboard.press('Escape');
    await level.says('sin atender a nadie');
    await page.getByRole('button', { name: 'Código' }).tap();
    await waits();
    await level.press('Volver al nivel');
    await level.says('Soy un hilo');
  },
  { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
);

await check('niveles · en un teléfono bajo, nada tapa el botón que hay que tocar', async (page) => {
  await page.setViewportSize({ width: 375, height: 553 });
  for (const [id, name] of [
    ['01-setinterval-counter', 'Soltar la caja'],
    ['02-main-thread', 'Soltar la caja'],
    ['16-compositor-vs-main', 'No sé'],
  ]) {
    await openExample(page, id);
    const button = page.locator('.lv-actions button', { hasText: name });
    await button.waitFor({ timeout: 30_000 });
    // What a finger would touch, all over it.
    const covered = await button.evaluate((el) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      const spots = [0.1, 0.3, 0.5, 0.7, 0.9].flatMap((x) => [0.25, 0.5, 0.75].map((y) => [x, y]));
      return spots.filter(([x, y]) => {
        const there = document.elementFromPoint(left + width * x, top + height * y);
        return !el.contains(there);
      }).length;
    });
    assert(covered === 0, `${id}: en ${covered} de 15 lugares, «${name}» está tapado`);
  }
});

await check(
  'niveles · en un teléfono bajo, la pregunta baja con quien va a tocar tu página',
  async (page) => {
    await page.setViewportSize({ width: 375, height: 553 });
    await openExample(page, '16-compositor-vs-main');
    await page.locator('.lv-actions button', { hasText: 'No sé' }).waitFor({ timeout: 30_000 });
    const [down, hidden] = await page.evaluate(() => {
      const main = document.querySelector('.lv').closest('main');
      main.scrollTo(0, main.scrollHeight);
      const { top } = main.getBoundingClientRect();
      return [main.scrollTop, top - document.querySelector('.lv-bubble').getBoundingClientRect().top];
    });
    assert(down > 50, 'ahí ya entra todo: esta prueba no mira nada');
    assert(hidden <= 0, `la pregunta queda ${Math.round(hidden)} px arriba de la pantalla`);
  },
);

await check('16 · el aro ya gira cuando main se traba, y ahí sale quién lo movía', async (page) => {
  await openExample(page, '16-compositor-vs-main');
  const level = await playerOf(page);
  await page.evaluate(() => {
    const probe = { drawnAt: null, longTasks: [] };
    window.__probe = probe;
    new MutationObserver(() => {
      const ring = document.querySelector('.lv-page .ring');
      if (!ring || probe.watched) return;
      probe.watched = true;
      // Like in 04: it tells when the browser got to draw it. With main busy, nobody would.
      new ResizeObserver(() => (probe.drawnAt ??= performance.now())).observe(ring);
    }).observe(document.body, { subtree: true, childList: true });
    new PerformanceObserver((list) => {
      for (const { startTime, duration } of list.getEntries()) {
        probe.longTasks.push({ startTime, duration });
      }
    }).observe({ entryTypes: ['longtask'] });
  });

  // The bet is on the page itself: its things are the buttons.
  await level.press('tira');
  await level.says('La tira siguió: se frenó mi reloj');
  const { drawnAt, longTasks } = await page.evaluate(() => window.__probe);
  const freeze = longTasks.reduce((a, b) => (b.duration > a.duration ? b : a));
  assert(freeze.duration > 1500, `la caja trabó a main solo ${freeze.duration}ms`);
  assert(
    drawnAt !== null && drawnAt <= freeze.startTime,
    'el aro no llegó a verse antes de la traba',
  );
  const his = page.getByText('tira: de eso se ocupa el compositor');
  assert((await his.count()) === 0, 'la respuesta estaba a la vista antes de la pregunta');
  await level.says('Yo, el compositor');
  await his.waitFor({ state: 'attached', timeout: 5_000 });

  await level.press('Golpear la puerta');
  await level.press('Main, con JavaScript');
  await level.says('Se frenó conmigo');
  await level.press('El compositor, con CSS');
  await level.says('Siguió girando sin mí');
  const stars = (n) =>
    page
      .getByRole('button', { name: new RegExp(`^Tenés ${n} de 3 estrellas`) })
      .waitFor({ timeout: 30_000 });
  await stars(1); // it wasn't the first answer, and there is a rematch for that
  await level.press('Revancha');
  // A button appearing on the same spot ignores rapid taps for 700 ms (story.row.ts).
  await page.waitForTimeout(750);
  await level.press('El compositor, con CSS');
  await level.says('Siguió latiendo sin mí');
  await stars(2);
});

await check('lista · un doble clic en «Empezar de cero» no borra nada', async (page) => {
  await withAllStars(page);
  const played = () => page.evaluate(() => localStorage.getItem('wwp-story') ?? '');
  // The last one is a phone with the letters at 200 %: there, the buttons go one below the other.
  for (const width of [1440, 320, 195]) {
    await page.setViewportSize({ width, height: 700 });
    await openExample(page, 'armalo-vos');
    await page.getByRole('button', { name: 'Niveles y lecciones' }).click();
    const button = page.getByRole('button', { name: 'Empezar de cero' });
    await page.waitForTimeout(400); // the list slides in
    const { x, y, width: wide, height } = await button.boundingBox();
    for (const share of [0.1, 0.5, 0.9]) {
      await page.mouse.dblclick(x + wide * share, y + height / 2, { delay: 40 });
      await page.waitForTimeout(200); // what answers takes a moment to change
      assert((await played()).includes('prologo'), `a ${width} px, el segundo clic borró todo`);
      const no = page.getByRole('button', { name: 'No', exact: true });
      if (await no.count()) await no.click();
      await button.waitFor(); // or the next first click would find nothing there
    }
  }
  // And whoever does want to can still do it.
  await page.getByRole('button', { name: 'Empezar de cero' }).click();
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'Sí, borrar' }).click();
  assert(!(await played()).includes('prologo'), 'no se pudo empezar de cero');
});

await check('sonido · la música se corta con main, y el tambor sigue sin él', async (page) => {
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to instanceof AudioDestinationNode) {
        // It keeps the last 0.7 s that sounded. Read as soon as main is back, all of it is from
        // when he was busy.
        const ear = new AnalyserNode(this.context, { fftSize: 32768 });
        const wave = new Float32Array(ear.fftSize);
        connect.call(this, ear);
        window.__heard = { audio: this.context, whileBusy: null };
        let last = performance.now();
        setInterval(() => {
          const now = performance.now();
          if (now - last > 1500) {
            ear.getFloatTimeDomainData(wave);
            window.__heard.whileBusy = wave.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
          }
          last = now;
        }, 20);
      }
      return connect.call(this, to, ...rest);
    };
  });
  const audioIs = (state) =>
    page.waitForFunction((s) => window.__heard?.audio.state === s, state, { timeout: 5_000 });
  const whileBusy = () => page.evaluate(() => window.__heard.whileBusy);

  await openExample(page, 'prologo');
  let level = await playerOf(page);
  await level.press('Música y sonidos');
  await audioIs('running');
  await level.press('Pausa');
  await audioIs('suspended');
  await level.press('Seguir');
  await audioIs('running');
  await level.press('Soltar la caja');
  await level.says('la toco yo');
  const alone = await whileBusy();
  assert(alone !== null && alone < 0.001, `con main ocupado seguía sonando algo: ${alone}`);

  // The speaker stays as it was left, and here there is a drum that main gave away whole.
  await openExample(page, '16-compositor-vs-main');
  level = await playerOf(page);
  await level.press('No sé');
  await level.says('Mi música se cortó y el tambor no');
  const drum = await whileBusy();
  assert(drum > 0.01, `con main ocupado el tambor no se escuchó: ${drum}`);
});

await check('01 · salir a mitad de la jugada no deja nada corriendo', async (page) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openExample(page, '01-setinterval-counter');
  await (await playerOf(page)).press('Soltar la caja');
  await page.waitForTimeout(700); // los relojes ya andan y la caja está por caer

  // Se sale por el nombre del sitio, que está arriba de la lista y lleva a la portada.
  await page.getByRole('button', { name: 'Niveles y lecciones' }).click();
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

/** A time as the page writes it, in ms: "15 ms", "0,04 ms" or "0,2 s". */
const msOf = (text) =>
  Number(text.replace(/[^\d,]/g, '').replace(',', '.')) * (text.endsWith('ms') ? 1 : 1000);
const A_TIME = /^[\d,]+\s(s|ms)$/;
/** Until main says something like that, in his bubble. */
const mainSays = (page, text) =>
  page.locator('.e-line', { hasText: text }).waitFor({ timeout: 15_000 });

await check('05 · un error avisa solo; con el silencio, main mira el reloj', async (page) => {
  await openExample(page, '05-error-handling');
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  await press('La pesada');
  await mainSays(page, 'me iba avisando');
  await press('La rota');
  await mainSays(page, 'Él sigue ahí');
  const raw = await page.locator('.x-raw code').innerText();
  assert(raw.includes('JSON'), `el error no es el de leer los datos: «${raw}»`);
  await press('La sin fin');
  await mainSays(page, 'no me dijo nada');
  const waited = msOf(await page.locator('default-patience-clock text').textContent());
  assert(waited >= 2500, `main se cansó de esperar a los ${waited}ms`);
  await press('Despedirlo');
  await mainSays(page, 'Un error avisa');
  await page.getByRole('link', { name: /^Seguir:/ }).waitFor({ timeout: 10_000 });
  return raw;
});

await check('07 · darlas ocupa a main menos que copiarlas, y la que usa vuelve', async (page) => {
  await openExample(page, '07-transferable-objects');
  const press = (name) =>
    page.getByRole('button', { name, exact: true, disabled: false }).click({ timeout: 30_000 });
  /** How long the last thing that went that way kept main busy, in ms. */
  const took = async (row, what) => {
    const bar = page.locator('default-lesson-bar').nth(row).filter({ hasText: what });
    return msOf(await bar.getByText(A_TIME).innerText({ timeout: 30_000 }));
  };

  // First one that is given, with the worker just born: it is the case that used to measure the
  // start of the worker, and came out as slow as copying.
  await press('Una foto.');
  await press('Darla');
  const photo = await took(1, 'una foto');
  await press('Copiarlas');
  const loose = await took(0, 'sueltas');
  // The browser refuses to give loose objects: that is what brings this other button.
  await press('Darlas');
  await press('Juntarlas');
  await press('Darla');
  const box = await took(1, 'en una caja');
  assert(photo * 3 < loose, `dar una foto (${photo}ms) ocupó a main como copiar (${loose}ms)`);
  assert(box * 3 < loose, `dar la caja (${box}ms) ocupó a main como copiar (${loose}ms)`);

  // Main wanted to paint this one: what he gave is empty for him, and the worker gives it back.
  await press('Darla');
  await page.getByText('Me la devolvió').waitFor({ timeout: 10_000 });
  await press('Copiarla');
  await page.getByRole('link', { name: /^Seguir:/ }).waitFor({ timeout: 10_000 });
  return `sueltas ${loose}ms · en una caja ${box}ms · una foto ${photo}ms`;
});

await check('10 · la fila reparte mejor que darle todas a uno', async (page) => {
  await openExample(page, '10-worker-pool');
  /** With everything done, the bar says when each worker ended. */
  const took = async (row) => {
    const bar = page.locator('default-lesson-bar').nth(row);
    await bar.getByRole('img', { name: /^El 1 terminó/ }).waitFor({ timeout: 60_000 });
    return msOf(await bar.getByText(A_TIME).innerText());
  };
  const first = page.getByRole('button', { name: /al worker 1\b/ });
  for (let i = 0; i < 8; i++) await first.click();
  const hand = await took(0);
  await page.getByRole('button', { name: 'La fila', exact: true }).click();
  const line = await took(1);
  assert(line * 1.3 < hand, `la fila (${line}ms) no fue mucho mejor que uno solo (${hand}ms)`);
  await page.getByRole('link', { name: /^Seguir:/ }).waitFor({ timeout: 10_000 });
  return `todas a uno ${hand}ms · la fila ${line}ms`;
});

await check('11 · guardando solo la última, tu búsqueda llega mucho antes', async (page) => {
  await openExample(page, '11-backpressure-scheduling');
  /** Whoever looks for "naranja" that way: how many searches it took, and the wait, in ms. */
  const search = async (row, way) => {
    await page.getByRole('button', { name: way, exact: true }).click();
    const strip = page.locator('default-search-strip').nth(row);
    const wait = msOf(await strip.getByText(A_TIME).innerText({ timeout: 30_000 }));
    const found = await page.locator('.q-found').innerText();
    assert(found.startsWith('naranja'), `al final la página muestra «${found}»`);
    return { wait, searches: await strip.locator('.s-block').count() };
  };
  const onward = page.getByRole('link', { name: /^Seguir:/ });
  const last = await search(1, 'Solo la última');
  assert(!(await onward.isVisible()), 'la misión se cumplió sin nada con qué comparar');
  const all = await search(0, 'Una por letra');
  await onward.waitFor({ timeout: 10_000 });
  assert(all.searches === 7, `una por letra son 7 búsquedas, y el worker hizo ${all.searches}`);
  assert(last.searches < 7, 'el worker hizo también las búsquedas que ya no importaban');
  assert(last.wait * 2 < all.wait, `esperar ${last.wait}ms no es mucho menos que ${all.wait}ms`);
  return `una por letra ${all.wait}ms · solo la última ${last.wait}ms (${last.searches} búsquedas)`;
});

await check('14 · con el mapa cruza sin main, pero tu dedo espera a main', async (page) => {
  await openExample(page, '14-offscreen-canvas');
  const busy = page.getByRole('button', { name: 'Ocupar a main' });
  await busy.click();
  await mainSays(page, 'Mi reloj se paró');
  const clocks = await page.locator('.o-clock p span').allInnerTexts();
  assert(clocks[1] === 'No paró.', `el reloj del worker también se frenó: «${clocks[1]}»`);
  await busy.click();
  await mainSays(page, 'no le pude avisar');
  await page.getByRole('button', { name: 'Darle el mapa' }).click();
  await busy.click();
  await mainSays(page, 'Cruzó sin mí');
  await page.getByRole('link', { name: /^Seguir:/ }).waitFor({ timeout: 10_000 });
  assert(await page.locator('.o-hint').isVisible(), 'nada muestra que el puente se toca');
  const bridge = await page.locator('default-bridge-scene').boundingBox();
  await busy.click();
  await page.waitForTimeout(200); // main is already at it
  await page.mouse.click(bridge.x + bridge.width * 0.7, bridge.y + bridge.height * 0.37);
  await mainSays(page, 'recién ahora te oigo');
  return `el reloj de main: ${clocks[0]}`;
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
    const wall = await paintWallWithTurns(page);
    assert(wall.bricks === 24, `hay ${wall.bricks} manos de pintura en 24 ladrillos`);
    assert(wall.painters === 2, 'pintó uno solo');
    assert(wall.workers === 2, `hay ${wall.workers} workers, y no 2`);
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
    const [worker, main] = [0, 1].map((row) => page.locator('default-lesson-strip').nth(row));
    await page.getByRole('button', { name: 'Arreglar la foto' }).click();
    await main.getByText(/^[\d,]+\s(s|ms)$/).waitFor({ timeout: 30_000 });
    assert((await worker.innerText()) === '', 'el worker contestó, y no tendría que andar');
    // Sin esto el caso pasaría en falso si el worker hubiera cargado igual.
    assert(blocked > 0, 'el pedido del worker no pasó por el bloqueo: el caso no probó nada');
  },
  SIN_SERVICE_WORKER,
);

await check('app · la primera visita recarga una sola vez y queda aislada', async (page) => {
  // The slower the service worker is to install, the easier it was to reload too early.
  const slow = await serveDist('e2e-demos', process.argv[2], {
    port: 0,
    change: (name, body) =>
      name === 'coi-serviceworker.js'
        ? `if (typeof window === 'undefined') {
            self.addEventListener('install', () => {
              const from = Date.now();
              while (Date.now() - from < 500);
            });
          }
          ${body}`
        : body,
  });
  let loads = 0;
  page.on('request', (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) loads += 1;
  });
  try {
    await page.goto(slow.url(), { waitUntil: 'load', timeout: 60_000 });
    await page.waitForTimeout(3_000);
    const isolated = await page.evaluate(() => crossOriginIsolated);
    assert(isolated, 'la página quedó sin aislar: el ejemplo 12 no tendría memoria compartida');
    assert(loads === 2, `se cargó ${loads} veces, y tenían que ser 2`);
  } finally {
    slow.close();
  }
});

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

const EXPECTED_CHECKS = 46;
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
