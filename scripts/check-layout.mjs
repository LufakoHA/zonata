// Prüft im echten Browser, dass die Karte ihre Höhe behält: beim Wechsel auf die Favoriten
// (wenige, viele, keine), mit offener Raumliste und mit fester oder begrenzter Höhe.
// Nutzt das installierte Chrome. Aufruf: npm run check:layout
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const WIDTHS = [1280, 800, 390];
const problems = [];
let checks = 0;

function expectClose(label, actual, expected) {
  checks += 1;
  if (Math.abs(actual - expected) > 0.5)
    problems.push(`${label}: ${actual} px statt ${expected} px`);
}

function expectTrue(label, value) {
  checks += 1;
  if (!value) problems.push(label);
}

async function open(browser, origin, query) {
  const page = await browser.newPage({ viewport: { width: 1360, height: 1000 } });
  page.setDefaultTimeout(10_000);
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`${query}: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`${query}: ${error.message}`));
  await page.goto(`${origin}/?${query}`);
  const card = page.locator('zonata-card');
  await card.locator('.player').waitFor();
  // Erst messen, wenn die Favoriten geladen sind: Der Schnellzugriff gehört zur Wiedergabe.
  await page.waitForFunction(() =>
    ['ready', 'error'].includes(document.querySelector('zonata-card')?._favorites.state.status),
  );
  return { page, card };
}

const height = async (card) => (await card.locator('ha-card').boundingBox()).height;

/** Wechselt auf die Favoriten und wartet, bis sie fertig geladen sind. */
async function showFavorites(card) {
  await card.getByRole('tab', { name: 'Sonos Favoriten' }).click();
  await card.locator('.favorites').filter({ hasNotText: 'werden geladen' }).waitFor();
}

/** Ein fehlender Bereich zählt als „scrollt nicht“. */
const scrolls = async (locator) =>
  (await locator.count())
    ? locator.evaluate((element) => ({
        overflow: element.scrollHeight - element.clientHeight,
        bottom: element.hasAttribute('data-fade-bottom'),
      }))
    : { overflow: 0, bottom: false };

async function tabSwitch(browser, origin, width, favorites) {
  const query = `width=${width}&theme=dark&favorites=${favorites}`;
  const { page, card } = await open(browser, origin, query);
  const player = await height(card);
  await showFavorites(card);
  expectClose(`${query}: Favoriten`, await height(card), player);
  if (favorites === 'many') {
    const layer = await scrolls(card.locator('.layer'));
    expectTrue(`${query}: Favoritenliste scrollt nicht`, layer.overflow > 0);
    expectTrue(`${query}: unten keine Ausblendung`, layer.bottom);
  }
  await card.getByRole('tab', { name: 'Wiedergabe' }).click();
  expectClose(`${query}: zurück zur Wiedergabe`, await height(card), player);
  if (width < 720) {
    await card.locator('.toggle').click();
    expectClose(`${query}: Raumliste offen`, await height(card), player);
  }
  await page.close();
}

async function configured(browser, origin, width, setting, check) {
  const query = `width=${width}&theme=dark&favorites=many&height=${setting}`;
  const { page, card } = await open(browser, origin, query);
  const player = await height(card);
  check(query, player);
  const view = await scrolls(card.locator('.view'));
  if (setting === 'fixed') expectTrue(`${query}: Wiedergabe scrollt nicht`, view.overflow > 0);
  await showFavorites(card);
  expectClose(`${query}: Favoriten`, await height(card), player);
  if (width >= 720 && setting === 'fixed') {
    const rooms = await scrolls(card.locator('.rooms'));
    expectTrue(`${query}: Raumliste scrollt nicht`, rooms.overflow > 0);
  }
  await page.close();
}

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({ channel: 'chrome' });
  for (const width of WIDTHS) {
    for (const favorites of ['normal', 'many', 'empty']) {
      await tabSwitch(browser, origin, width, favorites);
    }
    await configured(browser, origin, width, 'fixed', (query, value) =>
      expectClose(`${query}: feste Höhe`, value, 480),
    );
    await configured(browser, origin, width, 'max', (query, value) => {
      checks += 1;
      if (value > 560.5) problems.push(`${query}: ${value} px, höchstens 560 px erlaubt`);
    });
  }
} finally {
  await browser?.close();
  await server.close();
}
console.log(problems.join('\n') || `${checks} Prüfungen, Kartenhöhe bleibt überall gleich.`);
process.exit(problems.length ? 1 : 0);
