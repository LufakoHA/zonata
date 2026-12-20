// Fotografiert die Karte in der Vorschau und prüft dabei: keine Konsolenfehler, keine Anfragen an
// fremde Adressen, kein waagerechter Überlauf. Nutzt das installierte Chrome.
// Aufruf: npm run screenshots (Bilder landen in screenshots/)
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const target = fileURLToPath(new URL('../screenshots/', import.meta.url));
const SCENES = [
  { name: 'a-breit', query: 'width=1280&theme=none' },
  { name: 'a-breit-nachtglas', query: 'width=1280&theme=nachtglas' },
  { name: 'a-mittel-hell', query: 'width=800&theme=light&lang=en' },
  { name: 'a-handy', query: 'width=390&theme=dark' },
  { name: 'a-handy-raumliste', query: 'width=390&theme=dark', open: true },
];

mkdirSync(target, { recursive: true });
// Eigener freier Port, damit eine offene Vorschau nicht stört.
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
const problems = [];
let browser;
try {
  await server.listen();
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({ channel: 'chrome' });
  for (const scene of SCENES) {
    const page = await browser.newPage({
      viewport: { width: 1360, height: 1000 },
      reducedMotion: 'reduce',
    });
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`${scene.name}: ${message.text()}`);
    });
    page.on('pageerror', (error) => problems.push(`${scene.name}: ${error.message}`));
    page.on('request', (request) => {
      const url = request.url();
      if (!url.startsWith(origin) && !url.startsWith('data:')) {
        problems.push(`${scene.name}: fremde Adresse ${url}`);
      }
    });
    await page.goto(`${origin}/?${scene.query}`);
    const card = page.locator('room-audio-card');
    await card.locator('.player').waitFor();
    if (scene.open) await card.locator('.toggle').click();
    const overflow = await card.evaluate((element) => {
      const layout = element.shadowRoot.querySelector('.layout');
      return layout.scrollWidth - layout.clientWidth;
    });
    if (overflow > 0) problems.push(`${scene.name}: ${overflow} px zu breit`);
    await card.screenshot({ path: `${target}${scene.name}.png` });
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
console.log(problems.join('\n') || `${SCENES.length} Bilder, keine Auffälligkeiten.`);
process.exit(problems.length ? 1 : 0);
