// Prüft Raum- und Favoriten-Karte: Größen, Abstände, Klickflächen und die Verbindung zur
// Hauptkarte. Gehört zu check-layout.mjs.
/* global Event, getComputedStyle, requestAnimationFrame, window */

/** Läuft im Browser: Mängel beider Begleitkarten. */
function inspect() {
  const found = [];
  for (const tag of ['zonata-rooms-card', 'zonata-favorites-card']) {
    const host = document.querySelector(tag);
    const root = host.shadowRoot;
    const card = root.querySelector('ha-card').getBoundingClientRect();
    const area = host.parentElement;
    const limit =
      area.getBoundingClientRect().bottom - parseFloat(getComputedStyle(area).paddingBottom);
    if (card.bottom > limit + 1) found.push(`${tag} ${Math.round(card.bottom - limit)} px zu hoch`);
    const buttons = [...root.querySelectorAll('button')].filter((button) => button.offsetParent);
    if (!buttons.length) found.push(`${tag} ohne Knopf`);
    for (const button of buttons) {
      const box = button.getBoundingClientRect();
      if (box.width < 43.5 || box.height < 43.5)
        found.push(
          `${button.className} nur ${Math.round(box.width)} × ${Math.round(box.height)} px`,
        );
      const scrolls = button.closest('.hscroller, .scroller');
      if (!scrolls && (box.right > card.right + 1 || box.bottom > card.bottom + 1))
        found.push(`${button.className} ragt heraus`);
      if (button.closest('.hscroller') && (box.top < card.top || box.bottom > card.bottom + 1))
        found.push(`${button.className} oben oder unten abgeschnitten`);
    }
    const list = root.querySelector('.rooms');
    if (list && list.clientHeight < 44) found.push('Raumliste zu niedrig');
    const tiles = buttons.filter((button) => button.matches('.favorite'));
    const boxes = tiles.map((tile) => tile.getBoundingClientRect());
    boxes.slice(1).forEach((box, index) => {
      const gap = box.left - boxes[index].right;
      if (gap > 15) found.push(`Lücke von ${Math.round(gap)} px zwischen den Kacheln`);
    });
  }
  return [...new Set(found)];
}

export async function checkCompanionSizes(open, browser, origin, section, report) {
  const query = `theme=dark&layout=medium&section=${section}&columns=12&companions=chips`;
  const { page } = await open(browser, origin, query);
  await page.locator('zonata-favorites-card .favorite:visible').first().waitFor();
  for (const [companions, minColumns, minRows] of [
    ['chips', 3, 1],
    ['list', 6, 4],
  ]) {
    for (let columns = minColumns; columns <= 12; columns++) {
      for (const rows of ['auto', 1, 2, 3, 4, 6]) {
        const size = {
          companions,
          columns,
          rooms_rows: rows === 'auto' ? rows : Math.max(rows, minRows),
          fav_rows: rows,
          fav_style: columns % 2 ? 'row' : 'grid',
        };
        await page.evaluate(async (values) => {
          const form = document.querySelector('#controls');
          for (const [key, value] of Object.entries(values))
            form.elements[key].value = String(value);
          form.elements.columns.dispatchEvent(new Event('change', { bubbles: true }));
          for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
        }, size);
        const found = await page.evaluate(inspect);
        report(
          `Begleitkarten ${section} px, ${companions}, ${columns} × ${rows}: ${found.join('; ')}`,
          !found.length,
        );
      }
    }
  }
  await page.close();
}

/** Raumwechsel, Favorit im richtigen Raum, nichts doppelt, Auswahl nach dem Neuladen. */
export async function checkCompanionLink(open, browser, origin, report) {
  for (const layout of ['full', 'medium', 'mini']) {
    for (const style of ['chips', 'list']) {
      const query = `theme=dark&width=390&layout=${layout}&companions=${style}`;
      const { page, card } = await open(browser, origin, query);
      const label = `${query}: `;
      const name = async () => (await card.locator('h2 .marquee').first().textContent()).trim();
      const doubled = await card
        .locator('.sidebar, .rooms-button, .tabs, .favorite, [role=tab], .group-button')
        .count();
      report(`${label}${doubled} doppelte Bedienelemente`, doubled === 0);
      if (style === 'list') await page.locator('zonata-rooms-card .room-current').click();
      await page
        .locator('zonata-rooms-card button[aria-current]')
        .filter({ hasText: 'Büro' })
        .click();
      report(`${label}Hauptkarte zeigt ${await name()} statt Büro`, (await name()) === 'Büro');
      const tile = page.locator('zonata-favorites-card .favorite:visible').nth(1);
      const target = await tile.getAttribute('aria-label');
      report(`${label}Favorit zielt auf „${target}“`, target.includes('Büro'));
      await tile.click();
      await page.locator('zonata-favorites-card .favorite.playing').waitFor();
      if (style === 'chips' && layout === 'medium') await longPress(page, label, report);
      await page.reload();
      await card.locator('.player, .compact').first().waitFor();
      report(`${label}nach dem Neuladen ${await name()} statt Büro`, (await name()) === 'Büro');
      await page.close();
    }
  }
}

/** Langes Drücken mit der Maus öffnet „Räume gruppieren“ mit diesem Raum als Hauptraum. */
async function longPress(page, label, report) {
  const chip = page.locator('zonata-rooms-card .chip').filter({ hasText: 'Bad' });
  await chip.hover();
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  const subtitle = page.locator('zonata-rooms-card dialog[open] #dialog-title + p');
  await subtitle.waitFor();
  const text = await subtitle.textContent();
  report(`${label}langes Drücken: „${text}“ statt Bad als Hauptraum`, text.includes('Bad'));
  const current = await page.locator('zonata-rooms-card .chip[aria-current=true]').textContent();
  report(`${label}langes Drücken wählt den Raum`, !current.includes('Bad'));
  await page.keyboard.press('Escape');
  await page
    .locator('zonata-rooms-card dialog[open]')
    .waitFor({ state: 'detached' })
    .catch(() => {});
}

/** Läuft im Browser: Lage und Größe der aufgeklappten Raum-Liste. */
function inspectOpenList() {
  const host = document.querySelector('zonata-rooms-card');
  const root = host.shadowRoot;
  const found = [];
  const row = root.querySelector('.room-current').getBoundingClientRect();
  const popover = root.querySelector('.rooms-popover');
  if (!popover) return ['Liste öffnet nicht'];
  const box = popover.getBoundingClientRect();
  // Unten, sonst oben, wenn darunter der Platz fehlt. Die Zeile bleibt sichtbar.
  if (box.top < row.bottom - 1 && box.bottom > row.top + 1) found.push('Liste verdeckt die Zeile');
  if (box.top < -1) found.push('Liste ragt oben aus dem Bild');
  if (box.width + 1 < row.width)
    found.push(`Liste ${Math.round(box.width)} px schmaler als die Karte`);
  if (box.bottom > window.innerHeight + 1) found.push('Liste ragt unten aus dem Bild');
  if (getComputedStyle(popover).position !== 'fixed') found.push('Liste nicht über den Karten');
  const card = host.shadowRoot.querySelector('ha-card').getBoundingClientRect();
  if (card.height > 57) found.push(`Karte wächst auf ${Math.round(card.height)} px`);
  for (const button of popover.querySelectorAll('button')) {
    const size = button.getBoundingClientRect();
    if (size.height < 43.5 && size.bottom <= box.bottom)
      found.push(`${button.className} nur ${Math.round(size.height)} px hoch`);
  }
  return found;
}

/** Zugeklappte Raum-Liste: eine Zeile, Liste über den Karten darunter, Escape und Wahl klappen zu. */
export async function checkCollapsedList(open, browser, origin, report) {
  for (const [section, columns, height] of [
    [374, 12, 844],
    [374, 6, 844],
    [500, 12, 640],
    [320, 12, 560],
  ]) {
    const query = `theme=dark&layout=medium&section=${section}&columns=${columns}&companions=list`;
    const { page, card } = await open(browser, origin, query, { width: 430, height });
    const label = `${query}, ${height} px hoch: `;
    const row = page.locator('zonata-rooms-card .room-current');
    await row.scrollIntoViewIfNeeded();
    const before = await card.evaluate((element) => element.getBoundingClientRect().top);
    await row.click();
    const found = await page.evaluate(inspectOpenList);
    report(`${label}${found.join('; ')}`, !found.length);
    const after = await card.evaluate((element) => element.getBoundingClientRect().top);
    report(`${label}Hauptkarte rückt um ${after - before} px`, Math.abs(after - before) < 1);
    await page.keyboard.press('Escape');
    const closed = await page.locator('zonata-rooms-card .rooms-popover').count();
    report(`${label}Escape klappt nicht zu`, closed === 0);
    const focused = await page.evaluate(
      () => document.querySelector('zonata-rooms-card').shadowRoot.activeElement?.className ?? '',
    );
    report(`${label}Fokus nach Escape auf „${focused}“`, focused.includes('room-current'));
    await row.click();
    await page.locator('zonata-rooms-card .rooms-popover .room').filter({ hasText: 'Bad' }).click();
    const name = await row.locator('.marquee').textContent();
    const still = await page.locator('zonata-rooms-card .rooms-popover').count();
    report(`${label}nach der Wahl ${name.trim()}, offen: ${still}`, name.includes('Bad') && !still);
    await page.close();
  }
}

/** Läuft im Browser: Namen unter und in den Kacheln aller Karten. */
function inspectNames(images) {
  const found = [];
  for (const tag of ['zonata-card', 'zonata-favorites-card']) {
    const root = document.querySelector(tag).shadowRoot;
    const card = root.querySelector('ha-card').getBoundingClientRect();
    const flat = document.querySelector(tag).hasAttribute('data-flat');
    for (const tile of root.querySelectorAll('.favorite.small')) {
      if (!tile.offsetParent) continue;
      const box = tile.getBoundingClientRect();
      const caption = tile.querySelector('.favorite-caption');
      const label = tile.querySelector('.favorite-label');
      const shown = (element) => element && getComputedStyle(element).display !== 'none';
      if (!tile.closest('.hscroller') && box.bottom > card.bottom + 1)
        found.push(`${tag}: Kachel ragt unten heraus`);
      if (!flat && !shown(caption)) found.push(`${tag}: Name fehlt unter der Kachel`);
      if (shown(caption)) {
        const text = caption.getBoundingClientRect();
        if (text.bottom > box.bottom + 1 || text.height < 12)
          found.push(`${tag}: Name abgeschnitten`);
      }
      // Ohne Bild und ohne Namen darunter steht der Name in der Kachel.
      if (!images && flat && !shown(label))
        found.push(`${tag}: Name fehlt in der Kachel ohne Bild`);
    }
  }
  return [...new Set(found)];
}

/** Namen unter den Favoriten: show_names in Hauptkarte (mittel) und Favoriten-Karte. */
export async function checkFavoriteNames(open, browser, origin, report) {
  for (const section of [374, 500]) {
    for (const images of ['on', 'off']) {
      const query = `theme=dark&layout=medium&section=${section}&columns=12&companions=chips&fav_names=on&favorite_images=${images}`;
      const { page } = await open(browser, origin, query);
      await page.locator('zonata-favorites-card .favorite:visible').first().waitFor();
      for (const [columns, rows, style] of [
        [12, 'auto', 'grid'],
        [12, 1, 'grid'],
        [12, 2, 'row'],
        [6, 3, 'grid'],
        [3, 'auto', 'row'],
      ]) {
        await page.evaluate(
          async (values) => {
            const form = document.querySelector('#controls');
            for (const [key, value] of Object.entries(values))
              form.elements[key].value = String(value);
            form.elements.columns.dispatchEvent(new Event('change', { bubbles: true }));
            for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
          },
          { columns, fav_rows: rows, fav_style: style },
        );
        const found = [
          ...(await page.evaluate(inspect)),
          ...(await page.evaluate(inspectNames, images === 'on')),
        ];
        report(`Namen ${query}, ${columns} × ${rows} ${style}: ${found.join('; ')}`, !found.length);
      }
      await page.close();
    }
  }
  // Ohne show_names trägt eine Kachel ohne Bild ihren Namen in sich.
  const query = 'theme=dark&layout=medium&section=374&columns=12&favorite_images=off';
  const { page, card } = await open(browser, origin, query);
  const tile = card.locator('.medium-favorites .favorite').first();
  await tile.waitFor();
  const label = await tile.locator('.favorite-label').evaluate((element) => ({
    display: getComputedStyle(element).display,
    height: element.getBoundingClientRect().height,
  }));
  report(
    `${query}: Name in der Kachel ${JSON.stringify(label)}`,
    label.display !== 'none' && label.height >= 12,
  );
  const icon = await tile
    .locator('.no-cover .icon')
    .evaluate((element) => getComputedStyle(element).display);
  report(`${query}: Notensymbol trotz Namen`, icon === 'none');
  await page.close();
}

/**
 * Läuft im Browser: Jede Kachel zeigt ihr Bild quadratisch und gleich groß wie die anderen der Liste,
 * auch bei Quer- und Hochformat oder sehr großen Bildern. Namen sind nicht breiter als die Kachel.
 */
function inspectTiles() {
  const found = [];
  const hosts = ['zonata-card', 'zonata-favorites-card']
    .map((tag) => document.querySelector(tag))
    .filter(Boolean);
  let lists = 0;
  for (const host of hosts) {
    for (const list of host.shadowRoot.querySelectorAll('.favorite-grid')) {
      const tiles = [...list.querySelectorAll('.favorite')].filter((tile) => tile.offsetParent);
      if (!tiles.length) continue;
      lists += 1;
      const sizes = [];
      for (const tile of tiles) {
        const box = tile.getBoundingClientRect();
        const art = tile.querySelector('.favorite-art').getBoundingClientRect();
        const name = tile.querySelector('.favorite-title').textContent.trim();
        const flat = host.hasAttribute('data-flat');
        if (!flat && Math.abs(art.width - art.height) > 1)
          found.push(`${name}: Bild ${Math.round(art.width)} × ${Math.round(art.height)} px`);
        if (art.width > box.width + 0.5 || art.height > box.height + 0.5)
          found.push(`${name}: Bild ragt aus der Kachel`);
        const picture = tile.querySelector('.favorite-art img')?.getBoundingClientRect();
        if (picture && (picture.width > art.width + 0.5 || picture.height > art.height + 0.5))
          found.push(`${name}: Bild größer als sein Feld`);
        const caption = tile.querySelector('.favorite-caption');
        if (caption?.offsetParent && caption.getBoundingClientRect().width > box.width + 0.5)
          found.push(`${name}: Name breiter als die Kachel`);
        if (caption?.offsetParent && caption.getBoundingClientRect().height > 26)
          found.push(`${name}: Name mehrzeilig`);
        sizes.push([Math.round(box.width), Math.round(art.width), Math.round(art.height)]);
      }
      const [first] = sizes;
      for (const size of sizes.slice(1))
        if (size.some((value, index) => Math.abs(value - first[index]) > 1))
          found.push(`Kacheln ungleich: ${JSON.stringify(sizes)}`);
    }
  }
  if (!lists) found.push('keine Kacheln');
  return [...new Set(found)];
}

/** Bilder im Quer- und Hochformat und sehr große Bilder in allen Kachel-Ansichten, mit und ohne Namen. */
export async function checkTileFormats(open, browser, origin, report) {
  const update = (page, values) =>
    page.evaluate(async (entries) => {
      const form = document.querySelector('#controls');
      for (const [key, value] of Object.entries(entries)) form.elements[key].value = String(value);
      form.elements.columns.dispatchEvent(new Event('change', { bubbles: true }));
      for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
    }, values);
  const waitImages = (page) =>
    page.waitForFunction(() =>
      ['zonata-card', 'zonata-favorites-card']
        .map((tag) => document.querySelector(tag)?.shadowRoot)
        .filter(Boolean)
        .flatMap((root) => [...root.querySelectorAll('.favorite-art img')])
        .every((image) => image.complete),
    );
  for (const names of ['on', 'off']) {
    // Favoriten-Karte als Reihe und Raster im Abschnitte-Layout.
    for (const section of [500, 374]) {
      const query = `theme=dark&layout=medium&section=${section}&columns=12&companions=chips&favorites=formats&fav_names=${names}`;
      const { page } = await open(browser, origin, query);
      await page.locator('zonata-favorites-card .favorite:visible').first().waitFor();
      for (const [columns, rows, style] of [
        [12, 'auto', 'row'],
        [12, 2, 'row'],
        [12, 1, 'row'],
        [12, 'auto', 'grid'],
        [12, 3, 'grid'],
        [6, 'auto', 'row'],
        [6, 4, 'grid'],
        [3, 'auto', 'row'],
      ]) {
        await update(page, { columns, fav_rows: rows, fav_style: style });
        await waitImages(page);
        const found = await page.evaluate(inspectTiles);
        report(
          `Bildformate ${query}, ${columns} × ${rows} ${style}: ${found.join('; ')}`,
          !found.length,
        );
      }
      await page.close();
    }
    // Schnellzugriff der Hauptkarte und Reiter „Sonos Favoriten“.
    for (const [width, layout, quick] of [
      [390, 'full', 'grid'],
      [390, 'full', 'row'],
      [800, 'full', 'grid'],
      [390, 'medium', 'grid'],
      [390, 'medium', 'row'],
      [800, 'medium', 'row'],
    ]) {
      const show = layout === 'full' ? '&show_quick=on' : '';
      const query = `width=${width}&theme=dark&layout=${layout}&quick=${quick}${show}&favorites=formats&fav_names=${names}`;
      const { page, card } = await open(browser, origin, query);
      await card.locator('.favorite.quick').first().waitFor();
      await waitImages(page);
      let found = await page.evaluate(inspectTiles);
      report(`Bildformate ${query}: ${found.join('; ')}`, !found.length);
      if (layout === 'full' && quick === 'grid') {
        await card.getByRole('tab', { name: 'Sonos Favoriten' }).click();
        await card.locator('.favorites .favorite').first().waitFor();
        await waitImages(page);
        found = await page.evaluate(inspectTiles);
        report(`Bildformate ${query}, Reiter Favoriten: ${found.join('; ')}`, !found.length);
      }
      await page.close();
    }
  }
}

/**
 * Feste Kopfzeile wie in Home Assistant (56 px): Die aufgeklappte Raum-Liste und das Popover der
 * Lautstärke öffnen nur im sichtbaren Bereich darunter, bei wenig Platz kürzer und innen scrollend.
 */
export async function checkHeaderInset(open, browser, origin, report) {
  const HEADER = 56;
  for (const [width, height] of [
    [390, 844],
    [390, 560],
    [430, 480],
  ]) {
    const query = `theme=dark&layout=medium&width=${width}&companions=list&ha_header=on`;
    const { page } = await open(browser, origin, query, { width, height });
    // Liste: Zeile ganz unten (öffnet nach oben) und direkt unter der Kopfzeile (öffnet nach unten).
    for (const where of ['unten', 'oben']) {
      await page.evaluate(
        ({ where: place, header }) => {
          const stage = document.querySelector('#rooms-stage');
          stage.style.marginTop = '0px';
          document.body.style.minHeight = `${window.innerHeight * 3}px`;
          window.scrollTo(0, 0);
          const row = document
            .querySelector('zonata-rooms-card')
            .shadowRoot.querySelector('.room-current')
            .getBoundingClientRect();
          const target = place === 'unten' ? window.innerHeight - row.height - 12 : header + 4;
          if (place === 'unten') stage.style.marginTop = `${target - row.top}px`;
          else window.scrollTo(0, row.top - target);
        },
        { where, header: HEADER },
      );
      await page.locator('zonata-rooms-card .room-current').click();
      await page.locator('zonata-rooms-card .rooms-popover').waitFor();
      const found = await page.evaluate((header) => {
        const root = document.querySelector('zonata-rooms-card').shadowRoot;
        const popover = root.querySelector('.rooms-popover');
        const box = popover.getBoundingClientRect();
        const row = root.querySelector('.room-current').getBoundingClientRect();
        const problems = [];
        if (box.top < header + 7) problems.push(`Liste beginnt bei ${Math.round(box.top)} px`);
        if (box.bottom > window.innerHeight + 1) problems.push('Liste ragt unten aus dem Bild');
        if (box.top < row.bottom - 1 && box.bottom > row.top + 1)
          problems.push('Liste verdeckt die Zeile');
        if (box.height < 100) problems.push(`Liste nur ${Math.round(box.height)} px hoch`);
        const cut = popover.scrollHeight > popover.clientHeight + 1;
        if (cut && !['auto', 'scroll'].includes(getComputedStyle(popover).overflowY))
          problems.push('Liste gekürzt, aber ohne Scrollen');
        return problems;
      }, HEADER);
      report(
        `Kopfzeile ${query}, ${width} × ${height}, Zeile ${where}: ${found.join('; ')}`,
        !found.length,
      );
      await page.keyboard.press('Escape');
      await page.locator('zonata-rooms-card .rooms-popover').waitFor({ state: 'detached' });
    }
    await page.close();
  }
  // Lautstärke der Gruppe in der vollen Ansicht: Der Regler steht oben, das Popover öffnet darunter oder bleibt unter der Kopfzeile.
  const query = 'theme=dark&layout=full&width=390&ha_header=on';
  const { page, card } = await open(browser, origin, query, { width: 390, height: 600 });
  await page.evaluate(() => {
    document.body.style.minHeight = `${window.innerHeight * 3}px`;
    const button = document
      .querySelector('zonata-card')
      .shadowRoot.querySelector('.volumes-button')
      .getBoundingClientRect();
    window.scrollTo(0, window.scrollY + button.top - 140);
  });
  await card.locator('.volumes-button').click();
  const box = await card.locator('.volume-popover').evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom };
  });
  report(
    `Kopfzeile ${query}: Lautstärke-Popover bei ${Math.round(box.top)}–${Math.round(box.bottom)} px`,
    box.top >= HEADER + 7 && box.bottom <= 601,
  );
  await page.close();
}
