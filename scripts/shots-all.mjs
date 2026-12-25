import { chromium } from 'playwright';
import { mkdir, rm } from 'node:fs/promises';

/**
 * A picture of every screen of each theme, in docs/screenshots (it is not tracked). It needs
 * the app running: `npm start`.
 */
const base = 'http://localhost:4200';
// The real themes: the ones in THEME_PACKS (src/app/theming/theme.registry.ts).
const themes = ['default'];
const dir = 'docs/screenshots';

// A level is taken as it opens. In a lesson every button of the demo is pressed first, so the
// picture shows its results: the names of the buttons do not have to be kept in sync here.
const levels = ['01-setinterval-counter', '02-main-thread', '16-compositor-vs-main'];
const lessons = [
  '03-basic-communication',
  '04-offloading-computation',
  '05-error-handling',
  '06-lifecycle-termination',
  '07-transferable-objects',
  '08-shared-worker',
  '09-worker-limits',
  '10-worker-pool',
  '11-backpressure-scheduling',
  '12-shared-array-buffer',
  '13-graceful-degradation',
  '14-offscreen-canvas',
  '15-clone-cost',
];

// From scratch: no picture is left of a screen that does not exist any more.
await rm(dir, { recursive: true, force: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1100, height: 1400 } });

/** Opens a screen, does something in it and takes its picture. */
async function take(path, file, act = async () => {}) {
  const page = await ctx.newPage();
  // Not 'networkidle': with a SharedWorker (08) it never comes.
  await page.goto(`${base}${path}`, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await act(page);
  await page.screenshot({ path: file, fullPage: true });
  await page.close();
}

/** Each button waits for the previous one: while it works, the demo does not let it be pressed. */
async function pressAll(page) {
  await page.waitForSelector('.e-demo-body');
  for (const button of await page.locator('.e-demo-body button').all()) {
    await button.click();
    await page.waitForTimeout(900);
  }
  // The green way out says it finished. In 08 it does not come: that one asks for another tab.
  await page.waitForSelector('.e-next-go', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(400);
}

for (const theme of themes) {
  await take(`/t/${theme}`, `${dir}/${theme}-home.png`);
  for (const id of [...levels, ...lessons]) {
    await mkdir(`${dir}/${id}`, { recursive: true });
    const act = lessons.includes(id) ? pressAll : undefined;
    await take(`/t/${theme}/example/${id}`, `${dir}/${id}/${theme}.png`, act);
  }
  console.log('done', theme);
}
await browser.close();
