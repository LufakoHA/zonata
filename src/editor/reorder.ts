/**
 * Wohin die gezogene Zeile fällt: Es zählt, über welche Zeilenmitten ihre vordere Kante gewandert
 * ist. Genau auf eine Zeile gezogen, nimmt sie deren Platz ein.
 */
export function dropIndex(
  boxes: readonly { top: number; height: number }[],
  from: number,
  dy: number,
): number {
  const middle = (index: number) => boxes[index]!.top + boxes[index]!.height / 2;
  const { top, height } = boxes[from]!;
  const upper = top + dy;
  let to = from;
  while (to < boxes.length - 1 && upper + height > middle(to + 1)) to++;
  while (to > 0 && upper < middle(to - 1)) to--;
  return to;
}

/**
 * Zeilen am Griff ziehen, mit Maus oder Finger. Bis zum Loslassen verschieben sich die Zeilen nur
 * optisch, damit das gezogene Element im Dokument bleibt. Escape bricht ab.
 */
export function startDrag(
  event: PointerEvent,
  row: HTMLElement,
  onDrop: (from: number, to: number) => void,
): void {
  if (event.button !== 0) return;
  event.preventDefault();
  const rows = [...row.parentElement!.children] as HTMLElement[];
  const boxes = rows.map((entry) => entry.getBoundingClientRect());
  const from = rows.indexOf(row);
  const start = event.clientY;
  let to = from;

  const move = (next: PointerEvent) => {
    if (next.pointerId !== event.pointerId) return;
    const dy = next.clientY - start;
    to = dropIndex(boxes, from, dy);
    rows.forEach((entry, index) => {
      const shift =
        index === from
          ? dy
          : index > from && index <= to
            ? -boxes[from]!.height
            : index < from && index >= to
              ? boxes[from]!.height
              : 0;
      entry.style.transform = shift ? `translateY(${shift}px)` : '';
    });
  };
  const stop = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', drop);
    window.removeEventListener('pointercancel', cancel);
    window.removeEventListener('keydown', key, true);
    row.classList.remove('dragging');
    for (const entry of rows) entry.style.transform = '';
  };
  const drop = (next: PointerEvent) => {
    if (next.pointerId !== event.pointerId) return;
    stop();
    if (to !== from) onDrop(from, to);
  };
  const cancel = (next: PointerEvent) => {
    if (next.pointerId === event.pointerId) stop();
  };
  const key = (next: KeyboardEvent) => {
    if (next.key !== 'Escape') return;
    // Sonst schlösse Home Assistant den ganzen Editor.
    next.preventDefault();
    next.stopPropagation();
    stop();
  };
  row.classList.add('dragging');
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', drop);
  window.addEventListener('pointercancel', cancel);
  window.addEventListener('keydown', key, true);
}
