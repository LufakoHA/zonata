// Prüft die Karte in allen Größen, die das Abschnitte-Layout von Home Assistant zulässt: jede
// Spaltenzahl und jede Zeilenzahl ab der Mindestgröße (getGridOptions), in drei Abschnittsbreiten.
// Nichts ragt heraus, nichts überlappt, die Bedienung ist sichtbar, unten bleibt keine Leerfläche.
// Wird von check-layout.mjs aufgerufen.
/* global Event, getComputedStyle, location, requestAnimationFrame */

const MAX_ROWS = 12;

/** Läuft im Browser und liefert die Befunde der gerade gezeigten Größe. */
function inspect() {
  const host = document.querySelector('zonata-card');
  const root = host.shadowRoot;
  const card = root.querySelector('ha-card').getBoundingClientRect();
  const found = [];
  const name = (element) =>
    `${element.localName}.${String(element.className?.baseVal ?? element.className)
      .trim()
      .replace(/\s+/g, '.')}`;
  const shown = (element) => {
    if (element.closest('dialog')) return false;
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return box.width > 2 && box.height > 2 && style.visibility !== 'hidden';
  };
  // Von einem Regler zählt der sichtbare Griff, seine Fläche reicht absichtlich weiter.
  const area = (element) => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    const middle = (top + bottom) / 2;
    return element.localName === 'input'
      ? { left, right, top: middle - 9, bottom: middle + 9 }
      : { left, right, top, bottom };
  };
  // Die Raumliste und die Kacheln der Favoriten scrollen, dort darf etwas verdeckt sein.
  const controls = [...root.querySelectorAll('button, input')].filter(
    (element) => shown(element) && !element.closest('.rooms, .swipe, .quick-favorites'),
  );
  const texts = [
    ...root.querySelectorAll(
      'h2, h3, .pill, p.artist, .byline, .time, .times > span, .volume-value, .volume-name',
    ),
  ].filter((element) => shown(element) && !element.closest('button, .rooms, .quick-favorites'));
  for (const element of [...controls, ...texts]) {
    const box = area(element);
    if (
      box.left < card.left - 1 ||
      box.right > card.right + 1 ||
      box.top < card.top - 1 ||
      box.bottom > card.bottom + 1
    )
      found.push(`${name(element)} ragt heraus`);
    if (element.localName === 'button') {
      const { width, height } = element.getBoundingClientRect();
      if (width < 43.5 || height < 43.5)
        found.push(`${name(element)} nur ${Math.round(width)} × ${Math.round(height)} px`);
    }
    if (element.localName === 'input' && box.right - box.left < 28)
      found.push(`${name(element)} nur ${Math.round(box.right - box.left)} px breit`);
  }
  const all = [...controls, ...texts];
  all.forEach((a, index) => {
    for (const b of all.slice(index + 1)) {
      if (a.contains(b) || b.contains(a)) continue;
      const [one, two] = [area(a), area(b)];
      const x = Math.min(one.right, two.right) - Math.max(one.left, two.left);
      const y = Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top);
      if (x > 1.5 && y > 1.5) found.push(`${name(a)} überlappt ${name(b)}`);
    }
  });
  // Schnellzugriff: eine Reihe mit gleichen Abständen, die Breite ist genutzt.
  const quick = [...root.querySelectorAll('.one-row .favorite')]
    .filter(shown)
    .map((element) => element.getBoundingClientRect());
  if (quick.length) {
    const list = root.querySelector('.one-row').getBoundingClientRect();
    if (new Set(quick.map(({ top }) => Math.round(top))).size > 1) found.push('zwei Reihen');
    quick.slice(1).forEach((box, index) => {
      if (box.left - quick[index].right > 15) found.push('Lücke zwischen den Kacheln');
    });
    if (root.querySelector('.one-row > [hidden]') && list.right - quick.at(-1).right > 15)
      found.push('rechts Platz für weitere Kacheln');
  }
  const has = (selector) => [...root.querySelectorAll(selector)].some(shown);
  const mode = has('.layout') ? 'voll' : has('.compact.medium') ? 'mittel' : 'mini';
  if (!has('.round.play')) found.push('Play fehlt');
  if (!has('h2')) found.push('Name fehlt');
  if (mode !== 'voll' && !has('.compact-cover, .more-button')) found.push('kein Weg zum Rest');
  if (mode !== 'mini') {
    // Ein nicht erreichbarer Lautsprecher meldet keine Lautstärke.
    const parts = ['.round.step', 'h3'];
    if (!location.search.includes('offline')) parts.push('.volume input');
    for (const part of parts) if (!has(part)) found.push(`${part} fehlt`);
  }
  for (const element of root.querySelectorAll('.compact-body, .view')) {
    const cut = element.scrollHeight - element.clientHeight;
    const wide = element.scrollWidth - element.clientWidth;
    if (cut > 1 && !element.querySelector('.quick-favorites'))
      found.push(`${cut} px abgeschnitten`);
    // In der vollen Ansicht zählt der Schein hinter dem Cover mit, er ist nur Farbe.
    if (wide > 1 && element.matches('.compact-body')) found.push(`${wide} px zu breit`);
  }
  const lowest = Math.max(...all.map((element) => area(element).bottom));
  const tiles = [...root.querySelectorAll('.favorite')].filter(shown);
  const end = Math.max(lowest, ...tiles.map((tile) => tile.getBoundingClientRect().bottom));
  const empty = card.bottom - end;
  // Ein Cover, das schon so breit ist wie die Karte, kann nicht weiter wachsen.
  const cover = root.querySelector('.compact-cover, .art')?.getBoundingClientRect().width ?? 0;
  if (empty > Math.max(24, card.height * 0.24) && cover < card.width * 0.8)
    found.push(`${Math.round(empty)} px leer`);
  return { mode, found: [...new Set(found)] };
}

export async function checkSections(open, browser, origin, layout, section, extra, report) {
  const query = `theme=dark&layout=${layout}&section=${section}&columns=12&rows=7${extra}`;
  const { page } = await open(browser, origin, query);
  const { min_columns, min_rows } = await page.evaluate(() =>
    document.querySelector('zonata-card').getGridOptions(),
  );
  const modes = {};
  for (let columns = min_columns; columns <= 12; columns++) {
    for (let rows = min_rows; rows <= MAX_ROWS; rows++) {
      await page.evaluate(
        async (size) => {
          const form = document.querySelector('#controls');
          for (const [key, value] of Object.entries(size)) form.elements[key].value = String(value);
          form.elements.rows.dispatchEvent(new Event('change', { bubbles: true }));
          // Messen, Anpassen und Neuzeichnen brauchen einige Bilder.
          for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
        },
        { columns, rows },
      );
      const { mode, found } = await page.evaluate(inspect);
      modes[mode] = (modes[mode] ?? 0) + 1;
      report(
        `Abschnitt ${section} px, ${layout}${extra}, ${columns} × ${rows} (${mode}): ${found.join('; ')}`,
        !found.length,
      );
    }
  }
  if (process.env.VERBOSE) console.log(layout, section, extra, modes);
  await page.close();
}
