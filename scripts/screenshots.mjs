// Fotografiert die Karte in der Vorschau und prüft dabei: keine Konsolenfehler, keine Anfragen an
// fremde Adressen, kein waagerechter Überlauf, Text gut lesbar und nicht abgeschnitten.
// Aufruf: npm run screenshots [-- webkit] [Namensanfang]. Bilder landen in screenshots/, mit
// „webkit“ (Technik von Safari) in screenshots/webkit/.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { ENGINE, launch } from './browser.mjs';
import { auditTexts } from './audit.mjs';

const target = fileURLToPath(
  new URL(ENGINE === 'webkit' ? '../screenshots/webkit/' : '../screenshots/', import.meta.url),
);

const room = (name) => (card) => card.locator('.room', { hasText: name }).click();
const button = (name) => (card) => card.getByRole('button', { name, exact: true }).click();
const visible = (selector) => (card) => card.locator(selector).first().waitFor();
const click = (selector) => (card) => card.locator(selector).first().click();

/**
 * `steps` bedienen die Karte vor dem Bild, `page` nimmt die ganze Seite auf, `phone` mit der
 * Fenstergröße eines Smartphones (422 × 844 px). Szenen mit 390 px Breite ohne `layout` zeigen
 * die mittlere Ansicht (ADR 0004); ältere Szenen bleiben mit `layout=full` bei der vollen.
 */
/** Kacheln der Favoriten-Karte sind geladen. */
const companionsReady = (card) =>
  card.page().locator('zonata-favorites-card .favorite:visible').first().waitFor();
const toEditor = (card) =>
  card
    .page()
    .locator('#editor')
    .evaluate((element) => element.scrollIntoView());
const SCENES = [
  { name: 'b-breit', query: 'width=1280&theme=none' },
  { name: 'b-breit-nachtglas', query: 'width=1280&theme=nachtglas' },
  { name: 'b-mittel-hell', query: 'width=800&theme=light&lang=en' },
  { name: 'b-handy', query: 'width=390&theme=dark&layout=full' },
  { name: 'b-handy-raumliste', query: 'width=390&theme=dark&layout=full', steps: [openList] },
  { name: 'b-radio', query: 'width=1280&theme=none', steps: [room('Bad')] },
  {
    name: 'b-meldung',
    query: 'width=1280&theme=none',
    steps: [button('Zufallswiedergabe'), visible('.toast')],
  },
  {
    name: 'b-fehler-hell',
    query: 'width=390&theme=light&services=error&layout=full',
    steps: [button('Weiter'), visible('.toast.error')],
  },
  { name: 'c-einzeln', query: 'width=1280&theme=none', steps: [room('Bad')] },
  { name: 'c-gruppe', query: 'width=1280&theme=none', steps: [setSlider('Gruppenlautstärke', 60)] },
  {
    name: 'c-stumm-handy-hell',
    query: 'width=390&theme=light&layout=full',
    steps: [click('.volumes-button'), button('Küche: Stummschalten'), visible('.mute.on')],
    page: true,
  },
  { name: 'd-fenster', query: 'width=1280&theme=none', steps: [button('Gruppieren')], page: true },
  {
    name: 'd-alle-handy',
    query: 'width=390&theme=nachtglas&layout=full',
    steps: [button('Gruppieren'), button('Alle auswählen'), visible('.toast')],
    page: true,
  },
  {
    name: 'd-aufgehoben-hell',
    query: 'width=800&theme=light',
    steps: [button('Gruppieren'), button('Gruppierung aufheben'), visible('.toast')],
    page: true,
  },
  {
    name: 'd-wartet',
    query: 'width=1280&theme=dark&services=slow',
    steps: [button('Gruppieren'), check('Bad')],
    page: true,
  },
  {
    name: 'e-schnellzugriff',
    query: 'width=1280&theme=none&show_quick=on',
    steps: [visible('.quick-favorites')],
  },
  {
    name: 'e-favoriten',
    query: 'width=1280&theme=none',
    steps: [tab('Sonos Favoriten'), visible('.favorites .favorite')],
  },
  {
    name: 'e-favoriten-handy-hell',
    query: 'width=390&theme=light&layout=full',
    steps: [tab('Sonos Favoriten'), visible('.favorites .favorite')],
  },
  {
    name: 'e-gestartet',
    query: 'width=800&theme=dark',
    steps: [
      tab('Sonos Favoriten'),
      visible('.favorites .favorite'),
      favorite('Beispielradio'),
      visible('.toast'),
    ],
  },
  {
    name: 'e-leer',
    query: 'width=800&theme=dark&favorites=empty',
    steps: [tab('Sonos Favoriten'), visible('.favorites-notice:has-text("Keine Sonos-Favoriten")')],
  },
  {
    name: 'e-fehler',
    query: 'width=800&theme=none&favorites=error',
    steps: [tab('Sonos Favoriten'), visible('.favorites-notice button')],
  },
  {
    name: 'e-bilder-aus',
    query: 'width=1280&theme=dark&favorite_images=off',
    steps: [tab('Sonos Favoriten'), visible('.favorites .favorite')],
  },
  {
    name: 'f-einzeln',
    query: 'width=1280&theme=none',
    steps: [room('Bad'), button('Klang & EQ')],
    page: true,
  },
  {
    name: 'f-soundbar-gruppe',
    query: 'width=1280&theme=dark',
    steps: [button('Klang & EQ')],
    page: true,
  },
  {
    name: 'f-ohne-eq-handy-hell',
    query: 'width=390&theme=light&layout=full',
    steps: [
      button('Gruppieren'),
      check('Roam'),
      visible('.player-head .pill:has-text("3 Räume gruppiert")'),
      button('Fertig'),
      button('Klang & EQ'),
      (card) => card.locator('.sound').evaluate((list) => (list.scrollTop = list.scrollHeight)),
    ],
    page: true,
  },
  {
    name: 'g-fenster',
    query: 'width=1280&theme=none',
    steps: [button('Einschlaftimer')],
    page: true,
  },
  {
    name: 'g-gesetzt-handy-hell',
    query: 'width=390&theme=light&layout=full',
    steps: [button('Einschlaftimer'), button('Timer auf 30 Minuten setzen'), visible('.toast')],
  },
  // Fehler Kartenhöhe: Wiedergabe und 30 Favoriten gleich hoch, PC und Handy.
  { name: 'h1-wiedergabe', query: 'width=1280&theme=dark&favorites=many', steps: [loaded] },
  {
    name: 'h1-favoriten-30',
    query: 'width=1280&theme=dark&favorites=many',
    steps: [loaded, tab('Sonos Favoriten'), visible('.layer .favorite')],
  },
  {
    name: 'h1-favoriten-30-gescrollt',
    query: 'width=1280&theme=dark&favorites=many',
    steps: [loaded, tab('Sonos Favoriten'), visible('.layer .favorite'), scrollHalf('.layer')],
  },
  {
    name: 'h1-handy-wiedergabe',
    query: 'width=390&theme=light&favorites=many&layout=full',
    steps: [loaded],
  },
  {
    name: 'h1-handy-favoriten-30',
    query: 'width=390&theme=light&favorites=many&layout=full',
    steps: [loaded, tab('Sonos Favoriten'), visible('.layer .favorite')],
  },
  {
    name: 'h1-handy-raumliste',
    query: 'width=390&theme=dark&favorites=many&layout=full',
    steps: [loaded, openList],
  },
  {
    name: 'h1-fest-480',
    query: 'width=1280&theme=none&height=fixed',
    steps: [loaded, scrollHalf('.view')],
  },
  {
    name: 'h1-handy-fest-480',
    query: 'width=390&theme=dark&height=fixed&favorites=many&layout=full',
    steps: [loaded, tab('Sonos Favoriten'), visible('.layer .favorite')],
  },
  // Handy-Ansicht: mittlere und Mini-Ansicht, Fenster der vollen Ansicht (ADR 0004).
  { name: 'i-handy-mittel', query: 'width=390&theme=dark', steps: [loaded] },
  { name: 'i-handy-mittel-hell-en', query: 'width=390&theme=light&lang=en', steps: [loaded] },
  { name: 'i-handy-mittel-reihe', query: 'width=390&theme=nachtglas&quick=row', steps: [loaded] },
  { name: 'i-handy-mini', query: 'width=390&theme=dark&layout=mini', steps: [loaded] },
  {
    name: 'i-handy-aufgeklappt',
    query: 'width=390&theme=dark',
    steps: [loaded, click('.expand-button'), visible('dialog.expanded .now')],
    page: true,
    phone: true,
  },
  {
    name: 'i-handy-aufgeklappt-favoriten',
    query: 'width=390&theme=light&favorites=many',
    steps: [
      loaded,
      click('.compact-cover'),
      tab('Sonos Favoriten'),
      visible('dialog.expanded .layer .favorite'),
    ],
    page: true,
    phone: true,
  },
  {
    name: 'i-handy-aufgeklappt-klang',
    query: 'width=390&theme=dark',
    steps: [loaded, click('.expand-button'), click('dialog.expanded .sound-button')],
    page: true,
    phone: true,
  },
  {
    name: 'i-handy-raeume',
    query: 'width=390&theme=dark&layout=mini',
    steps: [loaded, click('.rooms-button'), visible('dialog.sub .rooms')],
    page: true,
    phone: true,
  },
  {
    name: 'i-handy-voll-raster',
    query: 'width=390&theme=light&layout=full&show_quick=on',
    steps: [loaded],
  },
  {
    name: 'i-handy-voll-480',
    query: 'width=390&theme=dark&layout=full&height=fixed',
    steps: [loaded],
  },
  // Volle Ansicht flacher, Einzelregler im Popover, Cover passt sich der Höhe an (ADR 0005).
  { name: 'k-800', query: 'width=800&theme=dark', steps: [loaded] },
  {
    name: 'k-800-popover',
    query: 'width=800&theme=light&lang=en',
    steps: [loaded, volumes],
    page: true,
  },
  { name: 'k-800-480', query: 'width=800&theme=dark&height=480', steps: [loaded] },
  { name: 'k-600', query: 'width=600&theme=dark&layout=full', steps: [loaded] },
  { name: 'k-1280', query: 'width=1280&theme=nachtglas', steps: [loaded] },
  { name: 'k-1280-popover', query: 'width=1280&theme=none', steps: [loaded, volumes], page: true },
  { name: 'k-handy-560', query: 'width=390&theme=dark&layout=full&height=560', steps: [loaded] },
  {
    name: 'k-handy-480-popover',
    query: 'width=390&theme=dark&layout=full&height=480',
    steps: [loaded, volumes],
    page: true,
  },
  { name: 'k-handy-440', query: 'width=390&theme=light&layout=full&height=440', steps: [loaded] },
  {
    name: 'k-handy-mittel-popover',
    query: 'width=390&theme=dark',
    steps: [loaded, volumes],
    page: true,
    phone: true,
  },
  {
    name: 'k-handy-mini-popover',
    query: 'width=390&theme=light&layout=mini',
    steps: [loaded, volumes],
    page: true,
    phone: true,
  },
  {
    name: 'k-handy-aufgeklappt-popover',
    query: 'width=390&theme=dark',
    steps: [loaded, click('.expand-button'), click('dialog.expanded .volumes-button')],
    page: true,
    phone: true,
  },
  {
    name: 'k-handy-klein-aufgeklappt',
    query: 'width=343&theme=dark',
    steps: [loaded, click('.expand-button'), visible('dialog.expanded .now')],
    page: true,
    phone: { width: 375, height: 667 },
  },
  // Editor (Paket H) in der Vorschau, mit einfachem Ersatz für ha-form.
  {
    name: 'l-editor-favoriten',
    query: 'width=390&theme=dark&editor=on',
    steps: [loaded, editorGroup('favorites'), pickFavorites],
    page: true,
  },
  {
    name: 'l-editor-favoriten-handy',
    query: 'width=390&theme=light&editor=on&lang=en',
    steps: [loaded, editorGroup('favorites'), pickFavorites],
    page: true,
    phone: true,
  },
  {
    name: 'l-editor-raeume',
    query: 'width=390&theme=dark&editor=on',
    steps: [loaded, renameRoom, startRename],
    page: true,
  },
  {
    name: 'l-editor-raeume-handy',
    query: 'width=390&theme=light&editor=on&lang=en',
    steps: [loaded, renameRoom, dragRoom, showRooms],
    page: true,
    phone: true,
  },
  { name: 'l-ohne-bereiche', query: 'width=800&theme=dark&editor=on', steps: [loaded, hideAreas] },
  // Leer- und Fehlerzustände (Paket I).
  { name: 'n-offline', query: 'width=800&theme=dark&scenario=offline' },
  { name: 'n-offline-handy-hell', query: 'width=390&theme=light&scenario=offline' },
  { name: 'n-offline-mini', query: 'width=390&theme=dark&layout=mini&scenario=offline' },
  { name: 'n-leerlauf', query: 'width=800&theme=dark&scenario=idle' },
  { name: 'n-leerlauf-handy-hell', query: 'width=390&theme=light&scenario=idle' },
  { name: 'n-leerlauf-mini', query: 'width=390&theme=dark&layout=mini&scenario=idle' },
  { name: 'n-ohne-titel', query: 'width=800&theme=light&scenario=untitled' },
  { name: 'n-ohne-titel-handy', query: 'width=390&theme=dark&scenario=untitled' },
  { name: 'n-ohne-eq', query: 'width=800&theme=dark&scenario=no_eq' },
  { name: 'n-ohne-eq-handy-hell', query: 'width=390&theme=light&scenario=no_eq' },
  { name: 'n-leerlauf-schmal', query: 'width=390&theme=light&layout=full&scenario=idle' },
  {
    name: 'n-offline-favoriten',
    query: 'width=800&theme=light&scenario=offline',
    steps: [tab('Sonos Favoriten'), visible('.favorites-notice')],
  },
  {
    name: 'n-fremd',
    query: 'width=800&theme=dark&scenario=foreign&show_quick=on',
    steps: [loaded, room('Bad')],
  },
  { name: 'n-mittel-312', query: 'width=390&theme=dark&height=312', steps: [loaded] },
  // Abschnitte-Layout: Spalten × Zeilen, Abschnitt 500 px breit (Handy 374 px).
  ...[
    [3, 2],
    [3, 3],
    [4, 2],
    [4, 4],
    [6, 3],
    [6, 5],
    [6, 7],
    [6, 9],
    [8, 2],
    [8, 5],
    [8, 8],
    [12, 2],
    [12, 3],
    [12, 5],
    [12, 8],
  ].map(([columns, rows]) => ({
    name: `o-${columns}x${rows}`,
    query: `theme=${rows % 2 ? 'dark' : 'light'}&columns=${columns}&rows=${rows}`,
    steps: [loaded],
  })),
  {
    name: 'o-handy-6x7-lang',
    query: 'theme=dark&section=374&columns=6&rows=7&names=long',
    steps: [loaded],
  },
  {
    name: 'o-voll-8x7',
    query: 'theme=light&columns=8&rows=7&layout=full&names=long',
    steps: [loaded],
  },
  {
    name: 'o-6x7-menue',
    query: 'theme=dark&columns=6&rows=7',
    steps: [loaded, click('.more-button'), visible('.menu-popover')],
    page: true,
  },
  {
    name: 'p-begleit-chips',
    query: 'theme=dark&width=374&layout=medium&companions=chips',
    steps: [companionsReady],
    page: true,
  },
  {
    name: 'p-begleit-liste',
    query: 'theme=light&width=374&layout=mini&companions=list&fav_style=row',
    steps: [companionsReady],
    page: true,
  },
  {
    name: 'p-begleit-flach',
    query: 'theme=dark&width=374&layout=medium&companions=chips&fav_rows=1&names=long',
    steps: [companionsReady],
    page: true,
  },
  {
    name: 'p-begleit-zeilen',
    query: 'theme=light&width=374&layout=medium&companions=list&rooms_rows=4&fav_rows=3',
    steps: [companionsReady],
    page: true,
  },
  {
    name: 'p-begleit-voll',
    query: 'theme=none&width=800&layout=full&companions=chips&fav_rows=2',
    steps: [companionsReady],
    page: true,
  },
  {
    name: 'p-begleit-gruppieren',
    query: 'theme=dark&width=374&layout=medium&companions=chips',
    steps: [
      companionsReady,
      async (card) => {
        const page = card.page();
        await page.locator('zonata-rooms-card .chip').filter({ hasText: 'Büro' }).hover();
        await page.mouse.down();
        await page.waitForTimeout(700);
        await page.mouse.up();
        await page.locator('zonata-rooms-card dialog[open]').waitFor();
      },
    ],
    page: true,
  },
  {
    name: 'p-begleit-zugeklappt',
    query: 'theme=dark&width=374&layout=medium&companions=list&fav_names=on',
    steps: [companionsReady],
    page: true,
  },
  {
    name: 'p-begleit-aufgeklappt',
    query: 'theme=light&width=374&layout=medium&companions=list',
    steps: [
      companionsReady,
      async (card) => {
        const page = card.page();
        await page.locator('zonata-rooms-card').evaluate((element) => element.scrollIntoView());
        await page.locator('zonata-rooms-card .room-current').click();
        await page.locator('zonata-rooms-card .rooms-popover').waitFor();
      },
    ],
    page: true,
  },
  {
    name: 'p-begleit-kopfzeile',
    query: 'theme=dark&width=390&layout=medium&companions=list&ha_header=on',
    steps: [
      companionsReady,
      async (card) => {
        const page = card.page();
        // Zeile ganz unten: Die Liste öffnet nach oben und bleibt unter der Kopfzeile.
        await page.evaluate(() => {
          document.querySelector('#controls').style.display = 'none';
          const stage = document.querySelector('#rooms-stage');
          const row = document
            .querySelector('zonata-rooms-card')
            .shadowRoot.querySelector('.room-current')
            .getBoundingClientRect();
          stage.style.marginTop = `${globalThis.innerHeight - row.height - 12 - row.top}px`;
        });
        await page.locator('zonata-rooms-card .room-current').click();
        await page.locator('zonata-rooms-card .rooms-popover').waitFor();
      },
    ],
    page: true,
    phone: { width: 390, height: 560 },
  },
  {
    name: 'p-namen-mittel',
    query: 'theme=dark&section=374&columns=12&layout=medium&fav_names=on',
    steps: [visible('.medium-favorites .favorite')],
  },
  {
    name: 'p-bildformate-reihe',
    query:
      'theme=dark&section=500&columns=12&layout=medium&companions=chips&fav_style=row&fav_rows=2&favorites=formats&fav_names=on',
    steps: [companionsReady],
    page: true,
  },
  {
    name: 'p-bildformate-raster',
    query: 'theme=light&width=390&layout=full&show_quick=on&favorites=formats&fav_names=on',
    steps: [visible('.favorite.quick')],
  },
  {
    name: 'p-namen-ohne-bild',
    query: 'theme=light&section=374&columns=12&layout=medium&favorite_images=off',
    steps: [visible('.medium-favorites .favorite')],
  },
  {
    name: 'p-editor-raeume',
    query: 'theme=dark&width=390&companions=chips&editor=rooms',
    steps: [companionsReady, toEditor],
    page: true,
  },
  {
    name: 'p-editor-favoriten',
    query: 'theme=light&width=390&companions=chips&editor=favorites',
    steps: [companionsReady, toEditor],
    page: true,
  },
  { name: 'n-mittel-240', query: 'width=390&theme=light&height=240', steps: [loaded] },
];

function editorGroup(name) {
  return (card) => card.page().locator(`zonata-card-editor [data-group="${name}"] summary`).click();
}

const editorRow = (card, name) =>
  card.page().locator('zonata-card-editor .rooms li', { hasText: name });

/** Anzeigename in der Zeile vergeben, mit Enter übernehmen. */
async function renameRoom(card) {
  await editorRow(card, 'Büro').locator('.rename').click();
  const input = card.page().locator('zonata-card-editor .name-input');
  await input.fill('Arbeitszimmer');
  await input.press('Enter');
  await editorRow(card, 'Arbeitszimmer').waitFor();
}

async function startRename(card) {
  await editorRow(card, 'Küche').locator('.rename').click();
}

/** Zieht das Arbeitszimmer am Griff ganz nach oben und prüft, dass der Name mitkommt. */
async function dragRoom(card) {
  const { mouse } = card.page();
  await editorRow(card, 'Arbeitszimmer').scrollIntoViewIfNeeded();
  const handle = await editorRow(card, 'Arbeitszimmer').locator('.handle').boundingBox();
  await mouse.move(handle.x + 22, handle.y + 22);
  await mouse.down();
  await mouse.move(handle.x + 22, handle.y - 100, { steps: 5 });
  await mouse.move(handle.x + 22, handle.y - 400, { steps: 5 });
  await mouse.up();
  const first = card.page().locator('zonata-card-editor .rooms li').first();
  if (!(await first.textContent()).includes('Arbeitszimmer')) throw new Error('Ziehen wirkt nicht');
}

async function showRooms(card) {
  await card.page().locator('zonata-card-editor .rooms').scrollIntoViewIfNeeded();
}

/** Zwei Favoriten anhaken, den zweiten nach oben schieben. */
async function pickFavorites(card) {
  const rows = card.page().locator('zonata-card-editor .favorites');
  for (const name of ['Stadtfunk Jazz', 'Laufrunde']) await rows.getByLabel(name).first().check();
  await rows.getByRole('button', { name: /Laufrunde.*(nach oben|up)/ }).click();
  await card.locator('.favorite.quick').nth(1).waitFor();
  if ((await card.locator('.favorite.quick').count()) !== 2) throw new Error('Auswahl wirkt nicht');
  await rows.scrollIntoViewIfNeeded();
}

/** Raumliste und Reiter abschalten. */
async function hideAreas(card) {
  await editorGroup('areas')(card);
  for (const name of ['show_rooms', 'show_favorites']) {
    await card.page().locator(`zonata-card-editor input[name="${name}"]`).uncheck();
  }
}

async function volumes(card) {
  await card.locator('.volumes-button').first().click();
  await card.locator('.volume-popover').waitFor();
}

/** Wartet, bis die Favoriten geladen sind; der Schnellzugriff gehört zur Höhe der Wiedergabe. */
async function loaded(card) {
  await card
    .page()
    .waitForFunction(() =>
      ['ready', 'error'].includes(document.querySelector('zonata-card')?._favorites.state.status),
    );
}

function scrollHalf(selector) {
  return (card) =>
    card.locator(selector).evaluate((element) => {
      element.scrollTop = (element.scrollHeight - element.clientHeight) / 2;
      element.dispatchEvent(new globalThis.Event('scroll'));
    });
}

function tab(name) {
  return (card) => card.getByRole('tab', { name }).click();
}

function favorite(name) {
  return (card) => card.locator('.favorites .favorite', { hasText: name }).click();
}

function check(name) {
  return (card) => card.getByRole('checkbox', { name }).click();
}

function setSlider(name, value) {
  return (card) => card.getByRole('slider', { name, exact: true }).fill(String(value));
}

async function openList(card) {
  await card.locator('.toggle').click();
}

const only = process.argv.slice(2).find((argument) => argument !== 'webkit') ?? '';
const scenes = SCENES.filter((scene) => scene.name.startsWith(only));

mkdirSync(target, { recursive: true });
// Eigener freier Port, damit eine offene Vorschau nicht stört.
const server = await createServer({
  mode: 'check',
  server: { port: 0, strictPort: false },
  logLevel: 'error',
});
const problems = [];
let texts = 0;
let browser;

async function capture(origin, scene) {
  const page = await browser.newPage({
    // Fenster richten sich nach dem Bildschirm, die Karte nach ihrer Breite.
    viewport: scene.phone
      ? scene.phone === true
        ? { width: 422, height: 844 }
        : scene.phone
      : { width: scene.page && scene.query.includes('390') ? 422 : 1360, height: 1000 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(10_000);
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`${scene.name}: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`${scene.name}: ${error.message}`));
  // Fehler wie „ResizeObserver loop …“ kommen nur als Fehlerereignis, nicht als Ausnahme.
  await page.addInitScript(() =>
    globalThis.addEventListener('error', (event) => console.error(event.message)),
  );
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith(origin) && !url.startsWith('data:')) {
      problems.push(`${scene.name}: fremde Adresse ${url}`);
    }
  });
  await page.goto(`${origin}/?${scene.query}`);
  const card = page.locator('zonata-card');
  await card.locator('.player, .compact').first().waitFor();
  for (const step of scene.steps ?? []) await step(card);
  const overflow = await card.evaluate((element) => {
    const areas = [
      ...element.shadowRoot.querySelectorAll(
        '.layout, .track, .transport, .dialog-box, .candidates, .sound, .favorites, .quick-favorites, .layer, .compact-body, .expanded-box',
      ),
    ];
    return Math.max(...areas.map((area) => area.scrollWidth - area.clientWidth));
  });
  if (overflow > 0) problems.push(`${scene.name}: ${overflow} px zu breit`);
  // Fenster liegen über der Karte, dafür braucht es ein Bild der ganzen Seite.
  await (scene.page ? page : card).screenshot({ path: `${target}${scene.name}.png` });
  const audit = await auditTexts(
    page,
    'zonata-card, zonata-rooms-card, zonata-favorites-card, [id=editor-form] > *',
  );
  texts += audit.count;
  problems.push(...audit.problems.map((entry) => `${scene.name}: ${entry}`));
  await page.close();
}

try {
  await server.listen();
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await launch();
  // Einige Seiten gleichzeitig, sonst dauert ein voller Lauf mehrere Minuten.
  const queue = [...scenes];
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (queue.length) await capture(origin, queue.shift());
    }),
  );
} finally {
  await browser?.close();
  await server.close();
}
console.log(
  problems.join('\n') ||
    `${scenes.length} Bilder in ${ENGINE}, ${texts} Texte gemessen, keine Auffälligkeiten.`,
);
process.exit(problems.length ? 1 : 0);
