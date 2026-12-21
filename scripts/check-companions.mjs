// Prüft Raum- und Favoriten-Karte: Größen, Abstände, Klickflächen und die Verbindung zur
// Hauptkarte. Gehört zu check-layout.mjs.
/* global Event, getComputedStyle, requestAnimationFrame */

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
