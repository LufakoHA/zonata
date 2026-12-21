// Prüft im echten Browser, dass die Karte ihre Höhe behält: beim Wechsel auf die Favoriten
// (wenige, viele, keine), mit offener Raumliste und mit fester oder begrenzter Höhe. Dazu die
// mittlere und die Mini-Ansicht am Handy, das Fenster der vollen Ansicht, die einzeilige
// Kopfzeile und alle Varianten des Schnellzugriffs (ADR 0004).
// Aufruf: npm run check:layout (Chrome) oder npm run check:layout -- webkit (Technik von Safari)
/* global getComputedStyle, location */
import { createServer } from 'vite';
import { ENGINE, launch } from './browser.mjs';
import {
  checkCollapsedList,
  checkCompanionLink,
  checkCompanionSizes,
  checkFavoriteNames,
  checkHeaderInset,
  checkTileFormats,
} from './check-companions.mjs';
import { checkSections } from './check-sections.mjs';

const WIDTHS = [1280, 800, 390];
/** Abschnitte-Layout: Ansicht, Breite des Abschnitts in Pixeln, weitere Einstellungen. */
const SECTIONS = [
  ...[500, 374, 320].flatMap((section) =>
    ['auto', 'mini', 'medium', 'full'].map((layout) => [layout, section, '&names=long']),
  ),
  ['auto', 500, ''],
  ['auto', 1016, '&names=long'],
  ['auto', 374, '&scenario=idle'],
  ['auto', 500, '&scenario=offline'],
];
/** `npm run check:layout -- sections` prüft nur das Abschnitte-Layout. */
const only = process.argv.includes('sections');
/** `npm run check:layout -- tiles` prüft nur die Kachelbilder (Bildformate). */
const tilesOnly = process.argv.includes('tiles');
/** `npm run check:layout -- header` prüft nur Popover unter der Kopfzeile. */
const headerOnly = process.argv.includes('header');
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
  // Ohne erreichbaren Lautsprecher gibt es nichts zu laden.
  await page.waitForFunction(
    () =>
      location.search.includes('scenario=offline') ||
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
  if (width < 760) {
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
  // Cover und Bedienung passen hinein, also gibt es in der Wiedergabe nichts zu scrollen.
  expectTrue(`${query}: Wiedergabe scrollt ${view.overflow} px`, view.overflow <= 1);
  await essentials(query, card);
  await showFavorites(card);
  expectClose(`${query}: Favoriten`, await height(card), player);
  if (width >= 760 && setting === 'fixed') {
    const rooms = await scrolls(card.locator('.rooms'));
    expectTrue(`${query}: Raumliste scrollt nicht`, rooms.overflow > 0);
  }
  if (width < 760) await oneLineHead(query, card);
  await page.close();
}

/**
 * Kopfzeile, Titel, Interpret, Fortschritt, Knöpfe und Lautstärke sind ohne Scrollen zu sehen.
 * `root` ist die Karte oder das Fenster der vollen Ansicht.
 */
async function essentials(query, root) {
  const result = await root.evaluate((element) => {
    const scope = element.shadowRoot ?? element;
    const view = scope.querySelector('.view').getBoundingClientRect();
    const parts = ['.track h3', '.byline', '.progress', '.transport', '.volume'];
    const art = scope.querySelector('.now .cover').getBoundingClientRect();
    return {
      head: scope.querySelector('.player-head h2').getBoundingClientRect().height,
      hidden: parts.filter((part) => {
        const box = scope.querySelector(part)?.getBoundingClientRect();
        return !box || box.top < view.top - 1 || box.bottom > view.bottom + 1;
      }),
      wide: ['.track', '.deck', '.transport', '.volume'].filter((part) => {
        const box = scope.querySelector(part);
        return box.scrollWidth > box.clientWidth + 1;
      }),
      art: { width: Math.round(art.width), height: Math.round(art.height) },
      thumb: scope.querySelector('.layout').getAttribute('data-tight'),
    };
  });
  expectTrue(`${query}: Raumname fehlt`, result.head > 0);
  expectTrue(`${query}: nicht sichtbar: ${result.hidden.join(', ')}`, !result.hidden.length);
  expectTrue(`${query}: zu breit: ${result.wide.join(', ')}`, !result.wide.length);
  const { width, height } = result.art;
  expectTrue(`${query}: Cover ${width} × ${height} px nicht quadratisch`, width === height);
  const smallest = result.thumb === 'small' ? 56 : 95;
  expectTrue(`${query}: Cover nur ${width} px`, width >= smallest);
}

/**
 * Sichtbare Abstände: Balken → Play-Knopf und Play-Knopf → Lautstärke. Der zweite darf nicht
 * kleiner sein als der erste. In der mittleren Ansicht zählt das Symbol, dort fehlt der Rahmen.
 */
async function spacing(query, root) {
  const gap = await root.evaluate((element) => {
    const scope = element.shadowRoot ?? element;
    const box = (selector) => scope.querySelector(selector).getBoundingClientRect();
    const slider = box('.progress .slider');
    const play = box('.round.play');
    const volume = scope.querySelector('.compact-volume') ? '.volume .mute .icon' : '.volume';
    return {
      above: play.top - (slider.top + slider.height / 2 + 3),
      below: box(volume).top - play.bottom,
    };
  });
  const text = `${gap.above.toFixed(1)} px über, ${gap.below.toFixed(1)} px unter den Knöpfen`;
  expectTrue(
    `${query}: Abstände ungleich (${text})`,
    gap.below >= gap.above - 1 && gap.below <= gap.above + 6,
  );
}

/** Breiten, wie sie auf Tablets vorkommen, und der Bereich um jede Umschaltstelle. */
async function tablets(browser, origin) {
  const widths = [500, 599, 600, 700, 744, 759, 761, 762, 768, 780, 790, 820, 900, 1000, 1080];
  await Promise.all(
    [0, 1].map(async (offset) => {
      for (const width of widths.filter((_, index) => index % 2 === offset)) {
        const query = `width=${width}&theme=dark`;
        const { page, card } = await open(browser, origin, query);
        const value = await height(card);
        const medium = (await card.locator('.compact.medium').count()) === 1;
        if (process.env.VERBOSE)
          console.log(`${width} px: ${medium ? 'mittel' : 'voll'}, ${value} px`);
        expectTrue(`${query}: falsche Ansicht`, medium === width < 600);
        expectTrue(`${query}: ${value} px hoch`, value <= (medium ? 400 : 600));
        if (!medium) await essentials(query, card);
        await spacing(query, card);
        await page.close();
      }
    }),
  );
}

/** Feste Höhen, die Klein-Handys und Raster vorgeben. */
async function fixedHeights(browser, origin) {
  for (const [width, value] of [
    [390, 430],
    [390, 480],
    [390, 560],
    [390, 700],
    [600, 430],
    [760, 430],
    [800, 430],
    [1280, 430],
  ]) {
    const query = `width=${width}&theme=dark&height=${value}&layout=full`;
    const { page, card } = await open(browser, origin, query);
    expectClose(query, await height(card), value);
    await essentials(query, card);
    await spacing(query, card);
    await page.close();
  }
}

/** Volle Ansicht auf breiten Karten: flach, zweispaltig, ohne Schnellzugriff. */
async function flat(browser, origin) {
  for (const width of [600, 760, 800, 1280]) {
    const query = `width=${width}&theme=dark&layout=full`;
    const { page, card } = await open(browser, origin, query);
    const value = await height(card);
    expectTrue(`${query}: ${value} px hoch, höchstens 600 px erwartet`, value <= 600);
    const art = await card.locator('.now .cover').boundingBox();
    const deck = await card.locator('.deck').boundingBox();
    expectTrue(`${query}: nicht zweispaltig`, art.x + art.width <= deck.x);
    expectTrue(`${query}: Schnellzugriff sichtbar`, !(await card.locator('.quick').count()));
    await essentials(query, card);
    await oneLineHead(query, card);
    await page.close();
  }
}

/** Popover der Einzelregler: im Bild, bedienbar, schließt mit Escape, Pfeil und Klick daneben. */
async function popovers(browser, origin) {
  for (const [query, viewport, inWindow] of [
    ['width=800&theme=dark', undefined, false],
    ['width=1280&theme=dark', undefined, false],
    ['width=390&theme=dark&layout=full&height=480', PHONE, false],
    ['width=390&theme=dark', PHONE, false],
    ['width=390&theme=dark&layout=mini', PHONE, false],
    ['width=390&theme=dark', PHONE, true],
    ['width=343&theme=dark', { width: 375, height: 667 }, true],
  ]) {
    const { page, card } = await open(browser, origin, query, viewport);
    const label = `${query}${inWindow ? ' (Fenster)' : ''}: Popover`;
    const dialog = card.locator('dialog.expanded');
    if (inWindow) {
      await card.locator('.expand-button').click();
      const first = () =>
        card.evaluate((element) => {
          const { tagName, className } = element.shadowRoot.activeElement ?? {};
          return `${tagName}.${className}`;
        });
      expectTrue(
        `${label}: Fenster ohne Fokus (${await first()})`,
        (await first()) === 'DIALOG.expanded',
      );
      await page.keyboard.press(ENGINE === 'webkit' ? 'Alt+Tab' : 'Tab');
      expectTrue(`${label}: Tab führt zu ${await first()}`, (await first()).startsWith('BUTTON'));
      await essentials(`${query} (Fenster)`, dialog);
      await spacing(`${query} (Fenster)`, dialog);
    }
    const arrow = (inWindow ? dialog : card).locator('.volumes-button').first();
    const popover = card.locator('.volume-popover');
    await arrow.click();
    await popover.waitFor();
    const box = await popover.boundingBox();
    const size = page.viewportSize();
    expectTrue(
      `${label} ragt aus dem Bild`,
      box.x >= 0 &&
        box.y >= 0 &&
        box.x + box.width <= size.width &&
        box.y + box.height <= size.height,
    );
    // Auch wirklich obenauf: Der Mittelpunkt jedes Reglers gehört zum Popover.
    const reachable = await popover.evaluate((element) =>
      [...element.querySelectorAll('input, button')].every((control) => {
        const area = control.getBoundingClientRect();
        const hit = element
          .getRootNode()
          .elementFromPoint(area.x + area.width / 2, area.y + area.height / 2);
        return control === hit || control.contains(hit);
      }),
    );
    expectTrue(`${label}: Regler verdeckt`, reachable);
    await page.keyboard.press('Escape');
    expectTrue(`${label}: Escape schließt nicht`, (await popover.count()) === 0);
    if (inWindow)
      expectTrue(`${label}: Escape schließt auch das Fenster`, await dialog.isVisible());
    const focused = await card.evaluate((element) =>
      element.shadowRoot.activeElement?.classList.contains('volumes-button'),
    );
    expectTrue(`${label}: Fokus nicht zurück am Pfeil`, focused);
    await arrow.click();
    await popover.waitFor();
    await arrow.click();
    expectTrue(`${label}: Pfeil schließt nicht`, (await popover.count()) === 0);
    await arrow.click();
    await popover.waitFor();
    await page.mouse.click(2, 2);
    expectTrue(`${label}: Klick daneben schließt nicht`, (await popover.count()) === 0);
    if (inWindow) expectTrue(`${label}: Klick schließt das Fenster`, await dialog.isVisible());
    await page.close();
  }
}

/** In der Adresse gilt der letzte Wert, und Zahlen ohne Eintrag in der Auswahl gelten auch. */
async function previewSettings(browser, origin) {
  for (const [query, width] of [
    ['width=390', 390],
    ['width=800&theme=dark&width=390', 390],
    ['width=720&layout=full', 720],
    ['width=unsinn', 1280],
  ]) {
    const { page, card } = await open(browser, origin, query);
    expectClose(`Vorschau ?${query}: Breite`, (await card.boundingBox()).width, width);
    await page.close();
  }
}

/** Die Knöpfe stehen in der Zeile des Namens, nichts bricht darunter um. */
async function oneLineHead(query, card) {
  const name = await card.locator('.player-head h2').boundingBox();
  const boxes = await card.locator('.head-actions button').evaluateAll((buttons) =>
    buttons
      .map((button) => button.getBoundingClientRect().toJSON())
      // „⋯“ ist auf breiten Karten ausgeblendet.
      .filter((box) => box.width > 0),
  );
  expectTrue(`${query}: Kopfzeile ohne Knöpfe`, boxes.length > 0);
  expectTrue(
    `${query}: Kopfzeile bricht um`,
    boxes.every((box) => box.top < name.y + name.height && box.top === boxes[0].top),
  );
}

/** Kacheln des Schnellzugriffs: Spalten und Reihen nach ihrer Lage. */
async function tiles(locator) {
  const boxes = await locator.evaluateAll((elements) =>
    elements
      .map((element) => element.getBoundingClientRect().toJSON())
      .filter((box) => box.width > 0),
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
    const show = layout === 'full' ? '&show_quick=on' : '';
    const query = `width=390&theme=dark&layout=${layout}&quick=${style}${show}`;
    const { page, card } = await open(browser, origin, query, PHONE);
    const found = await tiles(card.locator('.favorite.quick'));
    if (style === 'off') {
      expectTrue(`${query}: Schnellzugriff trotz „off“`, found.count === 0);
    } else if (style === 'row') {
      expectTrue(`${query}: Reihe hat ${found.rows} Zeilen`, found.rows === 1);
      const row = await card.locator('.swipe').evaluate((element) => ({
        overflow: element.scrollWidth - element.clientWidth,
        end: element.hasAttribute('data-fade-end'),
        // Zentriert läge der Anfang links außerhalb und wäre auch mit Wischen nicht zu erreichen.
        start:
          element.firstElementChild.getBoundingClientRect().left -
          element.getBoundingClientRect().left,
      }));
      expectTrue(`${query}: erste Kachel um ${row.start} px verschoben`, Math.abs(row.start) < 1);
      expectTrue(`${query}: Reihe wischt nicht`, row.overflow > 0 && row.end);
    } else if (layout === 'full') {
      expectTrue(
        `${query}: ${found.columns} × ${found.rows} statt 3 × 1 Kacheln`,
        found.columns === 3 && found.rows === 1,
      );
    } else {
      expectTrue(
        `${query}: ${found.count} Kacheln in ${found.rows} Reihen statt 5 in 1`,
        found.count === 5 && found.rows === 1,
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
  // Fünf Zeilen im Abschnitte-Layout: Ohne Favoriten passt die mittlere Ansicht ohne Scrollen.
  const rows = 'width=500&theme=dark&layout=medium&show_quick=off&height=312';
  const small = await open(browser, origin, rows);
  const hidden = await small.card
    .locator('.compact-body')
    .evaluate((body) => body.scrollHeight - body.clientHeight);
  expectTrue(`${rows}: ${hidden} px abgeschnitten`, hidden <= 0);
  await small.page.close();
  const { page, card } = await open(browser, origin, 'width=800&theme=dark&layout=auto');
  expectTrue(
    'width=800&layout=auto: nicht die volle Ansicht',
    (await card.locator('.layout').count()) === 1,
  );
  await page.close();
}

/**
 * Mittlere Ansicht bei wenig Höhe: Die Bedienung bleibt ohne Scrollen sichtbar. Die Favoriten
 * stehen entweder ganz da oder gar nicht, und kommen bei mehr Höhe zurück.
 */
async function mediumHeights(browser, origin) {
  const { page, card } = await open(browser, origin, 'width=390&theme=dark&layout=medium');
  for (const px of [420, 390, 376, 340, 312, 280, 240, 420]) {
    await page.evaluate((height) => {
      const element = document.querySelector('zonata-card');
      element.setConfig({ ...element._config, height });
    }, px);
    await page.waitForTimeout(120);
    const found = await card.evaluate((element) => {
      const root = element.shadowRoot;
      const body = root.querySelector('.compact-body');
      const edge = body.getBoundingClientRect().bottom + 1;
      const row = root.querySelector('.medium-favorites').getBoundingClientRect();
      return {
        cut: ['.compact-track h3', '.progress', '.transport', '.volume'].filter(
          (selector) => root.querySelector(selector).getBoundingClientRect().bottom > edge,
        ),
        scroll: body.scrollHeight - body.clientHeight,
        favorites: row.height > 0,
      };
    });
    const query = `mittel, ${px} px hoch`;
    expectTrue(`${query}: abgeschnitten ${found.cut.join(', ')}`, !found.cut.length);
    expectTrue(`${query}: ${found.scroll} px zu scrollen`, found.scroll <= 1);
    expectTrue(`${query}: Favoriten falsch`, found.favorites === px >= 390);
  }
  await page.close();
}

/** Helles Theme: Laufbalken und Regler heben sich mit mindestens 3 : 1 vom Untergrund ab. */
async function lightAccent(browser, origin) {
  for (const query of ['width=1280', 'width=390']) {
    const { page, card } = await open(browser, origin, `theme=light&${query}`);
    const ratios = await card.evaluate((element) => {
      const root = element.shadowRoot;
      const context = document.createElement('canvas').getContext('2d');
      const luminance = (color) => {
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((value) => {
          const part = value / 255;
          return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const probe = document.createElement('i');
      root.querySelector('ha-card').append(probe);
      const read = (value) => {
        probe.style.color = value;
        return luminance(getComputedStyle(probe).color);
      };
      const bars = root.querySelector('.bars.playing');
      const accent = bars ? luminance(getComputedStyle(bars).color) : read('var(--_accent)');
      return ['var(--_surface)', 'var(--_raised)'].map(
        (back) => (read(back) + 0.05) / (accent + 0.05),
      );
    });
    expectTrue(
      `${query}, hell: Akzent nur ${ratios.map((ratio) => ratio.toFixed(2)).join(' und ')} : 1`,
      ratios.every((ratio) => ratio >= 3),
    );
    await page.close();
  }
}

/**
 * Lauftext: Nur zu lange Namen laufen, einmal durch und wieder von vorn, ohne beim Neuzeichnen von
 * vorn zu beginnen. Abgeschaltet oder bei „weniger Bewegung“ stehen sie still.
 */
async function marquees(browser, origin) {
  const running = (card, selector) =>
    card.evaluate((element, at) => {
      const line = element.shadowRoot.querySelector(`${at} .marquee`);
      const [animation] = line.firstElementChild.getAnimations();
      return { run: line.hasAttribute('data-run'), time: animation?.currentTime ?? 0 };
    }, selector);
  for (const [query, selector] of [
    ['columns=6&rows=7', '.compact-title h2'],
    ['columns=3&rows=3', '.compact-title h2'],
    ['width=390&layout=full', '.player-head h2'],
    ['width=1000', '.room-name'],
  ]) {
    const { page, card } = await open(browser, origin, `theme=dark&names=long&${query}`);
    await page.waitForTimeout(300);
    const first = await running(card, selector);
    expectTrue(`${query}: ${selector} läuft nicht`, first.run && first.time > 0);
    // Die Karte zeichnet jede Sekunde neu, der Lauftext darf dabei nicht neu beginnen.
    await page.waitForTimeout(1500);
    const later = await running(card, selector);
    expectTrue(`${query}: Lauftext beginnt neu`, later.time - first.time > 1200);
    const loop = await card.evaluate((element, at) => {
      const text = element.shadowRoot.querySelector(`${at} .marquee`).firstElementChild;
      const [animation] = text.getAnimations();
      animation.pause();
      const { duration } = animation.effect.getTiming();
      const left = (time) => {
        animation.currentTime = time;
        return text.getBoundingClientRect().left;
      };
      const start = left(0);
      return {
        rest: left(duration * 0.19) - start,
        way: start - left(duration * 0.9999),
        width: text.getBoundingClientRect().width,
      };
    }, selector);
    expectTrue(`${query}: keine Pause am Anfang`, Math.abs(loop.rest) < 0.5);
    // Am Ende steht die Kopie genau dort, wo der Text beginnt.
    expectTrue(`${query}: Sprung am Ende`, Math.abs(loop.way - loop.width - 48) < 2);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(1200);
    expectTrue(
      `${query}: läuft trotz „weniger Bewegung“`,
      !(await running(card, selector)).run && !(await running(card, selector)).time,
    );
    await page.close();
  }
  for (const query of ['columns=12&rows=7', 'columns=6&rows=7&names=long&marquee=off']) {
    const { page, card } = await open(browser, origin, `theme=dark&${query}`);
    await page.waitForTimeout(300);
    expectTrue(`${query}: läuft unnötig`, !(await running(card, '.compact-title h2')).run);
    await page.close();
  }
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
  await essentials(query, dialog);
  // Zum Scrollen die Favoriten nehmen: Die Wiedergabe passt immer hinein.
  await dialog.getByRole('tab', { name: 'Sonos Favoriten' }).click();
  await dialog.locator('.layer .favorite').first().waitFor();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(300);
  const state = await page.evaluate(() => {
    const view = document
      .querySelector('zonata-card')
      .shadowRoot.querySelector('.expanded-box .layer');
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
  // Jede Prüfung nutzt eine eigene Seite, deshalb dürfen sie nebeneinander laufen.
  // Die langen Reihen kommen zuerst, sonst wartet am Ende alles auf eine davon.
  const tasks =
    tilesOnly || headerOnly
      ? []
      : SECTIONS.map(
          ([layout, section, extra]) =>
            () =>
              checkSections(open, browser, origin, layout, section, extra, expectTrue),
        );
  if (!headerOnly) tasks.push(() => checkTileFormats(open, browser, origin, expectTrue));
  if (!tilesOnly) tasks.push(() => checkHeaderInset(open, browser, origin, expectTrue));
  if (!tilesOnly && !headerOnly)
    tasks.push(
      ...[500, 374, 320].map(
        (section) => () => checkCompanionSizes(open, browser, origin, section, expectTrue),
      ),
      () => checkCompanionLink(open, browser, origin, expectTrue),
      () => checkCollapsedList(open, browser, origin, expectTrue),
      () => checkFavoriteNames(open, browser, origin, expectTrue),
    );
  if (!only && !tilesOnly && !headerOnly)
    tasks.push(
      ...WIDTHS.flatMap((width) => [
        ...['normal', 'many', 'empty'].map(
          (favorites) => () => tabSwitch(browser, origin, width, favorites),
        ),
        () =>
          configured(browser, origin, width, 'fixed', (query, value) =>
            expectClose(`${query}: feste Höhe`, value, 480),
          ),
        () =>
          configured(browser, origin, width, 'max', (query, value) => {
            checks += 1;
            if (value > 560.5) problems.push(`${query}: ${value} px, höchstens 560 px erlaubt`);
          }),
      ]),
      ...[
        compactLayouts,
        quickStyles,
        fixedHeights,
        flat,
        tablets,
        mediumHeights,
        popovers,
        marquees,
        lightAccent,
        previewSettings,
      ].map((check) => () => check(browser, origin)),
    );
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (tasks.length) await tasks.shift()();
    }),
  );
} finally {
  await browser?.close();
  await server.close();
}
console.log(
  problems.join('\n') ||
    `${checks} Prüfungen in ${ENGINE} bestanden: Kartenhöhe, Ansichten, Fenster und Schnellzugriff.`,
);
process.exit(problems.length ? 1 : 0);
