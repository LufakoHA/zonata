// Misst im Browser, wie gut Text lesbar ist: Schriftfarbe gegen die Bildpunkte, die wirklich
// dahinter liegen, also samt Verlauf, Schein und Cover. Dazu abgeschnittene Texte.
/* global DOMRect, getComputedStyle, Image, innerHeight, innerWidth */

/** Sichtbare Texte der gewählten Elemente samt Schattenbäumen, mit Farbe und Lage. */
function collectTexts(selectors) {
  const found = [];
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const toRgba = (color) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = color;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const parent = (element) =>
    element.assignedSlot ?? element.parentElement ?? element.getRootNode().host ?? null;
  const contains = (outer, inner) => {
    for (let at = inner; at; at = parent(at)) if (at === outer) return true;
    return false;
  };
  const topmost = (x, y) => {
    let root = document;
    let hit = null;
    for (;;) {
      const next = root.elementFromPoint(x, y);
      if (!next || next === hit) return hit;
      hit = next;
      if (!next.shadowRoot) return hit;
      root = next.shadowRoot;
    }
  };
  const check = (element, text, rect, color) => {
    if (rect.width < 2 || rect.height < 2) return;
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    if (rect.left < 0 || rect.top < 0 || rect.right > innerWidth || rect.bottom > innerHeight)
      return;
    const hit = topmost(x, y);
    if (!hit || !(contains(element, hit) || contains(hit, element))) return;
    let opacity = 1;
    for (let at = element; at; at = parent(at)) {
      const style = getComputedStyle(at);
      if (style.visibility === 'hidden' || style.clipPath === 'inset(50%)') return;
      // Gesperrtes ist von der Kontrastregel ausgenommen.
      if (at.disabled || at.getAttribute?.('aria-disabled') === 'true') return;
      opacity *= Number(style.opacity);
      if (at.matches?.('.scroller, .hscroller')) {
        // Im weichen Rand ist Text absichtlich blass.
        const box = at.getBoundingClientRect();
        const fade = 48;
        if (at.scrollTop > 0 && rect.top < box.top + fade) return;
        if (at.scrollHeight - at.clientHeight - at.scrollTop > 1 && rect.bottom > box.bottom - fade)
          return;
      }
    }
    const style = getComputedStyle(element);
    const size = parseFloat(style.fontSize);
    found.push({
      text: text.trim().replace(/\s+/g, ' ').slice(0, 40),
      where: `${element.localName}.${String(element.className?.baseVal ?? element.className).split(' ')[0]}`,
      color: toRgba(color ?? style.color),
      opacity,
      large: size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700),
      cut:
        element.scrollWidth > element.clientWidth + 1 &&
        style.overflowX !== 'visible' &&
        style.textOverflow !== 'ellipsis',
      size,
      box: [rect.left, rect.top, rect.width, rect.height],
    });
  };
  const visit = (root) => {
    for (const element of root.querySelectorAll('*')) {
      if (element.shadowRoot) visit(element.shadowRoot);
      if (/^(style|script|option)$/.test(element.localName)) continue;
      if (element.localName === 'input' && element.type === 'text') {
        const rect = element.getBoundingClientRect();
        const box = new DOMRect(rect.left + 14, rect.top + rect.height / 2 - 6, 40, 12);
        if (element.value) check(element, element.value, box);
        else if (element.placeholder)
          check(
            element,
            element.placeholder,
            box,
            getComputedStyle(element, '::placeholder').color,
          );
        continue;
      }
      for (const node of element.childNodes) {
        if (node.nodeType !== 3 || !node.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const rect = range.getBoundingClientRect();
        // Der mit „…“ abgeschnittene Teil ist nicht zu sehen und zählt nicht.
        let seen = rect.right;
        for (let at = element; at && at !== root; at = at.parentElement) {
          if (getComputedStyle(at).overflowX !== 'visible')
            seen = Math.min(seen, at.getBoundingClientRect().right);
        }
        const box = new DOMRect(rect.left, rect.top, Math.max(0, seen - rect.left), rect.height);
        check(element, node.textContent, box);
      }
    }
  };
  const start = (root) => {
    for (const element of root.querySelectorAll('*')) {
      if (element.matches(selectors)) {
        visit(element);
        if (element.shadowRoot) visit(element.shadowRoot);
      } else if (element.shadowRoot) start(element.shadowRoot);
    }
  };
  start(document);
  return found;
}

/** Blendet Text überall aus, auch in Schattenbäumen, oder wieder ein. */
function hideText(hide) {
  const visit = (root) => {
    const old = root.querySelector('style[data-audit]');
    if (!hide) old?.remove();
    else if (!old) {
      const style = document.createElement('style');
      style.dataset.audit = '';
      style.textContent =
        '*, *::placeholder { color: transparent !important; caret-color: transparent !important; transition: none !important; }';
      (root === document ? document.head : root).append(style);
    }
    for (const element of root.querySelectorAll('*'))
      if (element.shadowRoot) visit(element.shadowRoot);
  };
  visit(document);
}

/** Schlechtester Kontrast je Text; ein Zwanzigstel der Bildpunkte darf darunter liegen. */
async function measure([image, texts]) {
  const picture = new Image();
  picture.src = `data:image/png;base64,${image}`;
  await picture.decode();
  const context = Object.assign(document.createElement('canvas'), {
    width: picture.width,
    height: picture.height,
  }).getContext('2d', { willReadFrequently: true });
  context.drawImage(picture, 0, 0);
  const scale = picture.width / innerWidth;
  const linear = (value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  };
  const luminance = ([r, g, b]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  return texts.map((entry) => {
    const [left, top, width, height] = entry.box.map((value) => Math.round(value * scale));
    const { data } = context.getImageData(left, top, Math.max(1, width), Math.max(1, height));
    const alpha = entry.color[3] * entry.opacity;
    const ratios = [];
    const step = Math.max(1, Math.floor(data.length / 4 / 600)) * 4;
    for (let index = 0; index < data.length; index += step) {
      const back = [data[index], data[index + 1], data[index + 2]];
      const front = back.map((value, part) => entry.color[part] * alpha + value * (1 - alpha));
      const [low, high] = [luminance(back), luminance(front)].sort((a, b) => a - b);
      ratios.push((high + 0.05) / (low + 0.05));
    }
    ratios.sort((a, b) => a - b);
    return ratios[Math.floor(ratios.length / 20)];
  });
}

/** Befunde als Text: Kontrast unter 4,5 : 1 (große Schrift 3 : 1) und hart abgeschnittene Texte. */
export async function auditTexts(page, selectors) {
  const texts = await page.evaluate(collectTexts, selectors);
  await page.evaluate(hideText, true);
  const image = (await page.screenshot()).toString('base64');
  await page.evaluate(hideText, false);
  const ratios = await page.evaluate(measure, [image, texts]);
  const problems = texts.flatMap((entry, index) => [
    ...(ratios[index] < (entry.large ? 3 : 4.5)
      ? [
          `Kontrast ${ratios[index].toFixed(2)} bei „${entry.text}“ (${entry.where}, ${entry.size} px)`,
        ]
      : []),
    ...(entry.cut ? [`abgeschnitten: „${entry.text}“ (${entry.where})`] : []),
  ]);
  return { count: texts.length, problems: [...new Set(problems)], sizes: texts.map((t) => t.size) };
}
