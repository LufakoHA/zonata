// Prüft im echten Browser, dass die Karte ihre Höhe behält: beim Wechsel auf die Favoriten
// (wenige, viele, keine), mit offener Raumliste und mit fester oder begrenzter Höhe. Dazu die
// mittlere und die Mini-Ansicht am Handy, das Fenster der vollen Ansicht, die einzeilige
// Kopfzeile und alle Varianten des Schnellzugriffs (ADR 0004).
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

/** Handy: so groß wie ein übliches Smartphone, damit das Fenster an die Displayhöhe stößt. */
const PHONE = { width: 422, height: 844 };

async function open(browser, origin, query, viewport = { width: 1360, height: 1000 }) {
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(10_000);
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`${query}: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`${query}: ${error.message}`));
  // Fehler wie „ResizeObserver loop …“ kommen nur als Fehlerereignis, nicht als Ausnahme.
  await page.addInitScript(() =>
    globalThis.addEventListener('error', (event) => console.error(event.message)),
  );
  await page.goto(`${origin}/?${query}`);
  const card = page.locator('zonata-card');
  await card.locator('.player, .compact').first().waitFor();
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
  const query = `width=${width}&theme=dark&favorites=${favorites}&layout=full`;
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
  const query = `width=${width}&theme=dark&favorites=many&height=${setting}&layout=full`;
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
  if (width < 720) await oneLineHead(query, card);
  await page.close();
}

/** Die Knöpfe stehen in der Zeile des Namens, nichts bricht darunter um. */
async function oneLineHead(query, card) {
  const name = await card.locator('.player-head h2').boundingBox();
  const boxes = await card
    .locator('.head-actions button')
    .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().toJSON()));
  expectTrue(`${query}: Kopfzeile ohne Knöpfe`, boxes.length > 0);
  expectTrue(
    `${query}: Kopfzeile bricht um`,
    boxes.every((box) => box.top < name.y + name.height && box.top === boxes[0].top),
  );
}

/** Kacheln des Schnellzugriffs: Spalten und Reihen nach ihrer Lage. */
async function tiles(locator) {
  const boxes = await locator.evaluateAll((elements) =>
    elements.map((element) => element.getBoundingClientRect().toJSON()),
  );
  return {
    count: boxes.length,
    columns: new Set(boxes.map((box) => Math.round(box.x))).size,
    rows: new Set(boxes.map((box) => Math.round(box.y))).size,
    small: boxes.every((box) => box.width >= 44 && box.height >= 44),
  };
}

async function quickStyles(browser, origin) {
  for (const [layout, style] of [
    ['full', 'grid'],
    ['full', 'row'],
    ['full', 'off'],
    ['medium', 'grid'],
    ['medium', 'row'],
    ['medium', 'off'],
  ]) {
    const query = `width=390&theme=dark&layout=${layout}&quick=${style}`;
    const { page, card } = await open(browser, origin, query, PHONE);
    const found = await tiles(card.locator('.favorite.quick'));
    if (style === 'off') {
      expectTrue(`${query}: Schnellzugriff trotz „off“`, found.count === 0);
    } else if (style === 'row') {
      expectTrue(`${query}: Reihe hat ${found.rows} Zeilen`, found.rows === 1);
      const row = await card.locator('.swipe').evaluate((element) => ({
        overflow: element.scrollWidth - element.clientWidth,
        end: element.hasAttribute('data-fade-end'),
      }));
      expectTrue(`${query}: Reihe wischt nicht`, row.overflow > 0 && row.end);
    } else if (layout === 'full') {
      expectTrue(
        `${query}: ${found.columns} × ${found.rows} statt 3 × 2 Kacheln`,
        found.columns === 3 && found.rows === 2,
      );
    } else {
      expectTrue(
        `${query}: ${found.count} Kacheln in ${found.rows} Reihen statt 4 in 1`,
        found.count === 4 && found.rows === 1,
      );
    }
    if (found.count) expectTrue(`${query}: Kacheln kleiner als 44 px`, found.small);
    if (layout === 'medium') await compactSize(query, card, 400);
    await page.close();
  }
}

/** Höhe der kompakten Karte, nichts ragt seitlich hinaus, Kopfzeile einzeilig. */
async function compactSize(query, card, limit) {
  const value = await height(card);
  checks += 1;
  if (value > limit + 0.5) problems.push(`${query}: ${value} px, höchstens ${limit} px erwartet`);
  const overflow = await card
    .locator('.compact-body')
    .evaluate((element) => element.scrollWidth - element.clientWidth);
  expectTrue(`${query}: ragt ${overflow} px seitlich hinaus`, overflow <= 0);
  const head = await card.locator('.compact-head').boundingBox();
  expectTrue(`${query}: Kopfzeile ${head.height} px hoch`, head.height <= 48);
}

async function compactLayouts(browser, origin) {
  for (const [layout, limit] of [
    ['auto', 400],
    ['medium', 400],
    ['mini', 210],
  ]) {
    const query = `width=390&theme=dark&favorites=many&layout=${layout}`;
    const { page, card } = await open(browser, origin, query, PHONE);
    expectTrue(`${query}: keine kompakte Ansicht`, (await card.locator('.compact').count()) === 1);
    await compactSize(query, card, limit);
    await expanded(query, page, card);
    await page.close();
  }
  const { page, card } = await open(browser, origin, 'width=800&theme=dark&layout=auto');
  expectTrue(
    'width=800&layout=auto: nicht die volle Ansicht',
    (await card.locator('.layout').count()) === 1,
  );
  await page.close();
}

/** Fenster der vollen Ansicht: höchstens Displayhöhe, scrollt innen, Seite bleibt stehen. */
async function expanded(query, page, card) {
  await page.evaluate(() => {
    document.body.style.minHeight = '3000px';
  });
  await card.locator('.expand-button').click();
  const dialog = card.locator('dialog.expanded');
  await dialog.locator('.now').waitFor();
  const box = await dialog.boundingBox();
  const viewport = page.viewportSize();
  expectTrue(
    `${query}: Fenster ${Math.round(box.y)}–${Math.round(box.y + box.height)} px ragt über das Display`,
    box.y >= 0 && box.y + box.height <= viewport.height,
  );
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(300);
  const state = await page.evaluate(() => {
    const view = document
      .querySelector('zonata-card')
      .shadowRoot.querySelector('.expanded-box .view');
    return {
      page: globalThis.scrollY,
      view: view.scrollTop,
      overflow: document.documentElement.style.overflow,
    };
  });
  expectTrue(`${query}: Seite scrollt hinter dem Fenster (${state.page} px)`, state.page === 0);
  expectTrue(`${query}: Inhalt im Fenster scrollt nicht`, state.view > 0);
  expectTrue(`${query}: Seite nicht gesperrt`, state.overflow === 'hidden');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  const after = await page.evaluate(() => document.documentElement.style.overflow);
  expectTrue(`${query}: Seite nach dem Schließen noch gesperrt`, after === '');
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
  await compactLayouts(browser, origin);
  await quickStyles(browser, origin);
} finally {
  await browser?.close();
  await server.close();
}
console.log(
  problems.join('\n') ||
    `${checks} Prüfungen bestanden: Kartenhöhe, Ansichten, Fenster und Schnellzugriff.`,
);
process.exit(problems.length ? 1 : 0);
