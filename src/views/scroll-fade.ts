/**
 * Bereiche mit der Klasse `scroller` scrollen ohne sichtbaren Balken. Geht es oben oder unten
 * weiter, blendet der Rand sanft aus. Die Attribute steuern die Maske in `styles.ts`.
 */
export const SCROLLER = 'scroller';

export function updateFade(element: Element): void {
  const { scrollTop, clientHeight, scrollHeight } = element;
  element.toggleAttribute('data-fade-top', scrollTop > 1);
  element.toggleAttribute('data-fade-bottom', scrollTop + clientHeight < scrollHeight - 1);
}

export function updateFades(root: ParentNode): void {
  root.querySelectorAll(`.${SCROLLER}`).forEach(updateFade);
}

/** Scroll-Ereignisse steigen nicht auf, darum lauscht die Karte in der Capture-Phase. */
export const scrollListener = {
  handleEvent(event: Event): void {
    const target = event.target;
    if (target instanceof Element && target.classList.contains(SCROLLER)) updateFade(target);
  },
  capture: true,
};
