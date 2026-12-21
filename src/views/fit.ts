import { fitTiles } from './favorites';
import { isCut } from './marquee';

/** Schmaler als so passt auch die engste Form der Ansicht nicht. */
const MIN_WIDTH = { full: 300, medium: 170 };
/** Größtes Cover der kompakten Ansichten, wenn die Karte höher ist als ihr Inhalt. */
const MAX_COVER = 420;

const height = (element: Element | null) => element?.getBoundingClientRect().height ?? 0;

/**
 * Bei begrenzter Höhe schrumpft das Cover per CSS bis 96 px. Reicht auch das nicht, bekommt die
 * Ansicht `data-tight`: Vorschaubild neben dem Titel (150, 96 oder 56 px) und engere Abstände.
 * Gemessen wird immer ohne `data-tight`, sonst käme die Ansicht aus der engen Form nicht zurück.
 * Ist die Karte höher als der Inhalt, wächst das Cover neben der Bedienung (`--_grow`).
 * Liefert `false`, wenn die Bedienung auch in der engsten Form nicht hineinpasst.
 */
export function fitHeight(layout: HTMLElement): boolean {
  const view = layout.querySelector('.view');
  const now = view?.querySelector('.now');
  const deck = now?.querySelector('.deck');
  if (!view || !now || !deck) return true;
  const scroll = view.scrollTop;
  layout.removeAttribute('data-tight');
  layout.style.removeProperty('--_grow');
  fitTiles(layout);
  const overflow = () =>
    Math.max(...[now, deck].map((element) => element.getBoundingClientRect().bottom)) +
    view.scrollTop -
    view.getBoundingClientRect().bottom;
  for (const size of ['large', 'medium', 'small']) {
    if (overflow() <= 1) break;
    layout.setAttribute('data-tight', size);
  }
  const fits = overflow() <= 1;
  const spare = view.clientHeight - height(now) - height(view.querySelector('.quick-favorites'));
  if (!layout.hasAttribute('data-tight') && spare > 8) {
    layout.style.setProperty('--_grow', `${Math.floor(spare)}px`);
  }
  if (view.scrollTop !== scroll) view.scrollTop = scroll;
  return fits && (layout.clientWidth === 0 || layout.clientWidth >= MIN_WIDTH.full);
}

/**
 * Mittlere und Mini-Ansicht. Wenig Höhe: Zuerst entfällt, was nicht zur Bedienung gehört (`bare`),
 * dann wird alles enger (`tight`). Viel Höhe: Das Cover wächst, entweder neben dem Titel
 * (`data-room="row"`) oder groß darüber (`data-room="tall"`); der Rest verteilt sich.
 * Liefert `false`, wenn die Bedienung auch in der engsten Form nicht hineinpasst.
 */
export function fitCompact(compact: HTMLElement): boolean {
  const body = compact.querySelector('.compact-body');
  if (!body) return true;
  const scroll = body.scrollTop;
  compact.removeAttribute('data-fit');
  compact.removeAttribute('data-room');
  compact.style.removeProperty('--_cover');
  fitTiles(compact);
  fitHead(compact);
  const overflow = () => body.scrollHeight - body.clientHeight;
  for (const step of ['bare', 'tight']) {
    if (overflow() <= 1) break;
    compact.setAttribute('data-fit', step);
  }
  const fits = overflow() <= 1;
  if (fits) fillHeight(compact, body);
  if (body.scrollTop !== scroll) body.scrollTop = scroll;
  const width = compact.clientWidth;
  return fits && (width === 0 || !compact.matches('.medium') || width >= MIN_WIDTH.medium);
}

/** Der Name hat Vorrang: Aus „2 aktiv“ wird die Zahl, reicht auch das nicht, entfällt sie. */
function fitHead(compact: Element): void {
  const name = compact.querySelector('.compact-title h2');
  compact.removeAttribute('data-head');
  for (const step of ['count', 'name']) {
    if (!name || !isCut(name)) break;
    compact.setAttribute('data-head', step);
  }
}

function fillHeight(compact: HTMLElement, body: Element): void {
  // In zwei Zeilen steht der Name neben dem Cover. Es bleibt bei seiner Größe und oben.
  const twoRows = compact.matches('.mini') && compact.dataset['fit'] === 'tight';
  if (twoRows && compact.clientWidth >= 300) return;
  const now = body.querySelector('.compact-now');
  const cover = now?.querySelector('.compact-cover');
  const text = now?.querySelector('.compact-track');
  const last = [...body.children].filter((child) => height(child) > 0).at(-1);
  if (!now || !cover || !text || !last) return;
  const spare =
    body.getBoundingClientRect().bottom -
    parseFloat(getComputedStyle(body).paddingBottom || '0') -
    last.getBoundingClientRect().bottom;
  if (!(spare > 8)) return;
  const width = now.clientWidth;
  const size = height(cover);
  const column = getComputedStyle(now).flexDirection === 'column';
  // In der Mini-Ansicht rückt die Lautstärke unter großem Cover in eine eigene Zeile.
  const volume =
    compact.matches('.mini') && width >= 260 ? height(body.querySelector('.volume')) + 4 : 0;
  const above = Math.min(
    width,
    MAX_COVER,
    column ? size + spare : height(now) + spare - height(text) - volume - 12,
  );
  const beside = Math.min(size + spare, width * 0.4);
  const tall = size > 0 && (column || above >= Math.max(size + 24, beside));
  compact.setAttribute('data-room', tall ? 'tall' : 'row');
  if (size === 0) return;
  const setCover = (px: number) => compact.style.setProperty('--_cover', `${Math.floor(px)}px`);
  const wanted = tall ? above : Math.max(size, beside);
  setCover(wanted);
  const cut = body.scrollHeight - body.clientHeight;
  if (cut > 0) setCover(Math.max(size, wanted - cut));
}
