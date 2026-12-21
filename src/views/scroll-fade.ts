/**
 * Bereiche mit der Klasse `scroller` scrollen ohne sichtbaren Balken. Geht es oben oder unten
 * weiter, blendet der Rand sanft aus. `hscroller` macht dasselbe waagerecht (links, rechts).
 * Die Attribute steuern die Maske in `styles.ts`.
 */
export const SCROLLER = 'scroller';
export const HSCROLLER = 'hscroller';

export function updateFade(element: Element): void {
  if (element.classList.contains(HSCROLLER)) {
    const { scrollLeft, clientWidth, scrollWidth } = element;
    element.toggleAttribute('data-fade-start', scrollLeft > 1);
    element.toggleAttribute('data-fade-end', scrollLeft + clientWidth < scrollWidth - 1);
    return;
  }
  const { scrollTop, clientHeight, scrollHeight } = element;
  element.toggleAttribute('data-fade-top', scrollTop > 1);
  element.toggleAttribute('data-fade-bottom', scrollTop + clientHeight < scrollHeight - 1);
}

export function updateFades(root: ParentNode): void {
  root.querySelectorAll(`.${SCROLLER}, .${HSCROLLER}`).forEach(updateFade);
}

/** Scroll-Ereignisse steigen nicht auf, darum lauscht die Karte in der Capture-Phase. */
export const scrollListener = {
  handleEvent(event: Event): void {
    const target = event.target;
    if (
      target instanceof Element &&
      (target.classList.contains(SCROLLER) || target.classList.contains(HSCROLLER))
    ) {
      updateFade(target);
    }
  },
  capture: true,
};
