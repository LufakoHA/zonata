// Bilder für die README aus der Vorschau, nach docs/images/. Nur nachgestellte Daten mit
// neutralen Namen, keine Bedienleiste der Vorschau. Danach `npm run check:privacy`: Es prüft
// auch die Metadaten der Bilder. Aufruf: npm run images
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { launch } from './browser.mjs';

const target = fileURLToPath(new URL('../docs/images/', import.meta.url));
const MARGIN = 12;

/** Bild des Bereichs, den alle genannten Elemente zusammen einnehmen. */
async function shoot(page, name, selectors, margin = MARGIN) {
  const boxes = [];
  for (const selector of selectors) {
    for (const element of await page.locator(selector).all()) {
      const box = await element.boundingBox();
      if (box && box.width && box.height) boxes.push(box);
    }
  }
  if (!boxes.length) throw new Error(`${name}: nichts zu sehen`);
  const left = Math.max(0, Math.min(...boxes.map((box) => box.x)) - margin);
  const top = Math.max(0, Math.min(...boxes.map((box) => box.y)) - margin);
  const right = Math.max(...boxes.map((box) => box.x + box.width)) + margin;
  const bottom = Math.max(...boxes.map((box) => box.y + box.height)) + margin;
  const clip = { x: left, y: top, width: right - left, height: bottom - top };
  await page.screenshot({ path: `${target}${name}.png`, clip });
}

const ready = (page) => page.locator('zonata-card').locator('.player, .compact').first().waitFor();
const favorites = (page) =>
  page.locator('zonata-card').locator('.medium-favorites .favorite').first().waitFor();
const companions = (page) =>
  page.locator('zonata-favorites-card .favorite:visible').first().waitFor();
const stages = ['#rooms-stage', '#stage', '#favorites-stage'];

const IMAGES = [
  { name: 'full', query: 'theme=dark&lang=en&width=1000&layout=full', shot: ['#stage'] },
  {
    name: 'medium',
    query: 'theme=dark&lang=en&section=374&columns=12&layout=medium',
    wait: favorites,
    shot: ['#stage'],
  },
  {
    name: 'mini',
    query: 'theme=light&lang=en&section=374&columns=12&layout=mini',
    shot: ['#stage'],
  },
  {
    name: 'companions',
    query: 'theme=dark&lang=en&width=374&layout=medium&companions=chips&fav_names=on',
    wait: companions,
    shot: stages,
  },
  {
    name: 'rooms-list',
    query: 'theme=light&lang=en&width=374&layout=medium&companions=list',
    wait: companions,
    act: async (page) => {
      await page.locator('zonata-rooms-card .room-current').click();
      await page.locator('zonata-rooms-card .rooms-popover').waitFor();
    },
    shot: ['#rooms-stage', 'zonata-rooms-card >> .rooms-popover'],
  },
  {
    name: 'grouping',
    query: 'theme=dark&lang=en&width=1000&layout=full',
    act: async (page) => {
      await page.locator('zonata-card .group-button').first().click();
      await page.locator('zonata-card dialog[open] .dialog-box').waitFor();
    },
    shot: ['zonata-card >> dialog[open] .dialog-box'],
    margin: 0,
  },
];

const server = await createServer({
  mode: 'check',
  server: { port: 0, strictPort: false },
  logLevel: 'error',
});
let browser;
try {
  await server.listen();
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await launch();
  mkdirSync(target, { recursive: true });
  for (const image of IMAGES) {
    const page = await browser.newPage({
      viewport: { width: 1360, height: 1100 },
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(15_000);
    await page.goto(`${origin}/?${image.query}`);
    // Die Bedienleiste der Vorschau gehört nicht ins Bild.
    await page.addStyleTag({ content: '#controls { display: none !important; }' });
    await ready(page);
    await image.wait?.(page);
    await image.act?.(page);
    // Lauftexte und Übergänge kommen zur Ruhe.
    await page.waitForTimeout(500);
    await shoot(page, image.name, image.shot, image.margin);
    await page.close();
  }
  console.log(`${IMAGES.length} Bilder in docs/images/.`);
} finally {
  await browser?.close();
  await server.close();
}
