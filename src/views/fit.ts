/**
 * Bei begrenzter Höhe schrumpft das Cover per CSS bis 96 px. Reicht auch das nicht, bekommt die
 * Ansicht `data-tight`: Vorschaubild neben dem Titel (150, 96 oder 56 px) und engere Abstände.
 * Gemessen wird immer ohne `data-tight`, sonst käme die Ansicht aus der engen Form nicht zurück.
 */
export function fitHeight(layout: Element | undefined): void {
  const view = layout?.querySelector('.view');
  const now = view?.querySelector('.now');
  const deck = now?.querySelector('.deck');
  if (!layout || !view || !now || !deck) return;
  const scroll = view.scrollTop;
  layout.removeAttribute('data-tight');
  const overflow = () =>
    Math.max(...[now, deck].map((element) => element.getBoundingClientRect().bottom)) +
    view.scrollTop -
    view.getBoundingClientRect().bottom;
  for (const size of ['large', 'medium', 'small']) {
    if (overflow() <= 1) break;
    layout.setAttribute('data-tight', size);
  }
  if (view.scrollTop !== scroll) view.scrollTop = scroll;
}
