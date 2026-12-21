import { html, type TemplateResult } from 'lit';

/** Abstand zwischen Ende und neuem Anfang des Lauftexts, wie in styles.ts. */
const GAP = 48;
/** Geschwindigkeit in Pixeln je Sekunde. */
const SPEED = 30;
/** Anteil eines Durchlaufs, in dem der Text am Anfang stehen bleibt (`@keyframes marquee`). */
const REST = 0.2;

/**
 * Text, der als Lauftext durchläuft, wenn er nicht in seine Zeile passt. Sonst steht er still.
 * `content` erlaubt mehrere Teile; `text` ist derselbe Inhalt als reiner Text.
 */
export function marqueeView(text: string, content: unknown = text): TemplateResult {
  return html`<span class="marquee" title=${text}><span data-text=${text}>${content}</span></span>`;
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Zuletzt gemessener Stand der zweizeiligen Titel, damit der Lauftext nicht neu beginnt. */
const measured = new WeakMap<Element, string>();

/**
 * Ein Titel mit zwei Zeilen läuft erst, wenn auch die zweite nicht reicht. Dann steht er in einer.
 */
function checkLines(title: HTMLElement, text: string): void {
  const key = [text, title.clientWidth, getComputedStyle(title).fontSize].join('|');
  if (measured.get(title) === key) return;
  measured.set(title, key);
  title.removeAttribute('data-single');
  title.toggleAttribute('data-single', title.scrollHeight > title.clientHeight + 1);
}

/** Misst alle Lauftexte neu. `enabled`: Einstellung `marquee`. */
export function updateMarquees(root: ParentNode, enabled: boolean): void {
  const on = enabled && !reducedMotion();
  for (const element of root.querySelectorAll<HTMLElement>('.marquee')) {
    const inner = element.firstElementChild as HTMLElement;
    const title = element.closest<HTMLElement>('.track h3');
    element.toggleAttribute('data-on', on);
    if (title && on) checkLines(title, element.title);
    else if (title) {
      measured.delete(title);
      title.removeAttribute('data-single');
    }
    const width = Math.ceil(inner.getBoundingClientRect().width);
    const room = element.clientWidth;
    const run = on && room > 0 && width > room + 1;
    if (run) {
      const distance = width + GAP;
      element.style.setProperty('--_shift', `${-distance}px`);
      element.style.setProperty('--_time', `${(distance / SPEED / (1 - REST)).toFixed(1)}s`);
    }
    element.toggleAttribute('data-run', run);
  }
}

/** Ragt der Text über seine Zeile hinaus? */
export function isCut(element: Element): boolean {
  const line = element.querySelector('.marquee');
  const inner = line?.firstElementChild;
  return !!line && !!inner && inner.getBoundingClientRect().width > line.clientWidth + 1;
}
